//! Saved cross-type queries: a named file under `queries/`, its CRUD routes,
//! and the merged results read.
//!
//! A query is a space-level document, not a view: it names one to twenty types,
//! one filter every named type can satisfy, and sorts only by `title` or
//! `updated_at` so one global order is meaningful. The file is the truth; the
//! index rebuilds its map from `queries/*.yml`.

use std::collections::BTreeSet;

use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::routing::{get, patch};
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{Value, json};
use thing_core::compute::Evaluator;
use thing_core::index::SpaceIndex;
use thing_core::model::{Filter, FilterOp, MAX_QUERIES, MAX_QUERY_NAME_LEN, QueryDef, Role, Sort};
use thing_core::query;
use thing_core::slug::key_from_name;
use thing_core::store::{SpaceStore, query_path};
use thing_core::validate;
use time::OffsetDateTime;

use super::values::{Projection, space_timezone};
use super::{ApiJson, ApiQuery, clean_text, member_names, space_for, uuid_param};
use crate::auth::Caller;
use crate::error::ApiError;
use crate::state::SharedState;

/// Rows a results read returns when the caller does not say.
const DEFAULT_LIMIT: usize = 50;
/// Most rows one results read will return, so a page cannot be unbounded.
const MAX_LIMIT: usize = 500;

pub fn routes() -> Router<SharedState> {
    Router::new()
        .route("/api/spaces/{space}/queries", get(list).post(create))
        .route(
            "/api/spaces/{space}/queries/{key}",
            patch(update).delete(remove),
        )
        .route("/api/spaces/{space}/queries/{key}/results", get(results))
}

/// `GET /api/spaces/{space}/queries` [viewer]
async fn list(
    State(state): State<SharedState>,
    caller: Caller,
    Path(space): Path<String>,
) -> Result<Json<Vec<QueryDef>>, ApiError> {
    let space = uuid_param(&space, "space")?;
    let handle = space_for(&state, &caller, space, Role::Viewer)?;
    Ok(Json(
        handle.with_index(|index| index.queries().cloned().collect()),
    ))
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct CreateQueryRequest {
    name: String,
    types: Vec<String>,
    #[serde(default)]
    filter: Option<Filter>,
    #[serde(default)]
    sorts: Option<Vec<Sort>>,
}

/// `POST /api/spaces/{space}/queries` [editor]
async fn create(
    State(state): State<SharedState>,
    caller: Caller,
    Path(space): Path<String>,
    ApiJson(body): ApiJson<CreateQueryRequest>,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    let space = uuid_param(&space, "space")?;
    let handle = space_for(&state, &caller, space, Role::Editor)?;
    let name = clean_text("name", &body.name, MAX_QUERY_NAME_LEN)?;
    let key = key_from_name(&name);
    let def = QueryDef {
        key: key.clone(),
        name,
        types: body.types,
        filter: body.filter.unwrap_or_else(empty_filter),
        sorts: body.sorts.unwrap_or_default(),
    };

    let _guard = handle.write.lock().await;
    handle.with_index(|index| -> Result<(), ApiError> {
        if index.queries().count() >= MAX_QUERIES {
            return Err(ApiError::validation(
                "queries",
                format!("a space holds at most {MAX_QUERIES} queries"),
            ));
        }
        if let Some(existing) = index
            .queries()
            .find(|query| query.name.trim().to_lowercase() == def.name.to_lowercase())
        {
            return Err(ApiError::conflict(
                format!("query {} already exists", existing.key),
                json!({ "reason": "query name exists", "query": existing.key }),
            ));
        }
        if index.query_def(&key).is_some() {
            return Err(ApiError::conflict(
                format!("query {key} already exists"),
                json!({ "reason": "query key exists", "query": key }),
            ));
        }
        validated(index, &def)
    })?;

    handle.store.save_query(&def, None)?;
    let path = query_path(&key);
    handle.with_index_mut(|index| index.reload_file(&handle.store, &path))?;
    handle.broadcast("query.saved", json!({ "key": key }));
    tracing::info!(space = %space, user = %caller.user.id, key = %key, "query created");
    Ok((StatusCode::CREATED, Json(json!(def))))
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct PatchQueryRequest {
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    types: Option<Vec<String>>,
    #[serde(default)]
    filter: Option<Filter>,
    #[serde(default)]
    sorts: Option<Vec<Sort>>,
}

/// `PATCH /api/spaces/{space}/queries/{key}` [editor]
///
/// The key is minted once from the name; an edit changes the display name, the
/// types, the filter and the sorts, never the key.
async fn update(
    State(state): State<SharedState>,
    caller: Caller,
    Path((space, key)): Path<(String, String)>,
    ApiJson(body): ApiJson<PatchQueryRequest>,
) -> Result<Json<Value>, ApiError> {
    let space = uuid_param(&space, "space")?;
    let handle = space_for(&state, &caller, space, Role::Editor)?;
    if body.name.is_none() && body.types.is_none() && body.filter.is_none() && body.sorts.is_none()
    {
        return Err(ApiError::validation("body", "nothing to change"));
    }
    let name = body
        .name
        .as_deref()
        .map(|name| clean_text("name", name, MAX_QUERY_NAME_LEN))
        .transpose()?;

    let _guard = handle.write.lock().await;
    let next = handle.with_index(|index| -> Result<QueryDef, ApiError> {
        let def = index
            .query_def(&key)
            .ok_or_else(|| ApiError::not_found(format!("query {key}")))?;
        let mut next = def.clone();
        if let Some(name) = name {
            next.name = name;
        }
        if let Some(types) = body.types {
            next.types = types;
        }
        if let Some(filter) = body.filter {
            next.filter = filter;
        }
        if let Some(sorts) = body.sorts {
            next.sorts = sorts;
        }
        if let Some(existing) = index.queries().find(|query| {
            query.key != key && query.name.trim().to_lowercase() == next.name.to_lowercase()
        }) {
            return Err(ApiError::conflict(
                format!("query {} already exists", existing.key),
                json!({ "reason": "query name exists", "query": existing.key }),
            ));
        }
        validated(index, &next)?;
        Ok(next)
    })?;

    let path = query_path(&key);
    let expected = handle.with_index(|index| index.fingerprint(&path));
    handle.store.save_query(&next, expected)?;
    handle.with_index_mut(|index| index.reload_file(&handle.store, &path))?;
    handle.broadcast("query.saved", json!({ "key": key }));
    tracing::info!(space = %space, user = %caller.user.id, key = %key, "query updated");
    Ok(Json(json!(next)))
}

/// `DELETE /api/spaces/{space}/queries/{key}` [editor]
async fn remove(
    State(state): State<SharedState>,
    caller: Caller,
    Path((space, key)): Path<(String, String)>,
) -> Result<StatusCode, ApiError> {
    let space = uuid_param(&space, "space")?;
    let handle = space_for(&state, &caller, space, Role::Editor)?;

    let _guard = handle.write.lock().await;
    if handle.with_index(|index| index.query_def(&key).is_none()) {
        return Err(ApiError::not_found(format!("query {key}")));
    }
    handle.store.remove_query(&key)?;
    let path = query_path(&key);
    handle.with_index_mut(|index| index.reload_file(&handle.store, &path))?;
    handle.broadcast("query.deleted", json!({ "key": key }));
    tracing::info!(space = %space, user = %caller.user.id, key = %key, "query deleted");
    Ok(StatusCode::NO_CONTENT)
}

/// `GET /api/spaces/{space}/queries/{key}/results` [viewer]
///
/// Reads every named type, filters and sorts the combined rows through the core
/// query engine, then pages them. A type the space no longer holds contributes
/// nothing rather than deleting or failing the saved query.
async fn results(
    State(state): State<SharedState>,
    caller: Caller,
    Path((space, key)): Path<(String, String)>,
    mut params: ApiQuery,
) -> Result<Json<Value>, ApiError> {
    let space = uuid_param(&space, "space")?;
    let handle = space_for(&state, &caller, space, Role::Viewer)?;
    let limit = params
        .parse::<usize>("limit")?
        .unwrap_or(DEFAULT_LIMIT)
        .min(MAX_LIMIT);
    let offset = params.parse::<usize>("offset")?.unwrap_or(0);
    params.finish()?;

    let members = member_names(&state, &handle)?;
    let body = handle.with_index(|index| -> Result<Value, ApiError> {
        let def = index
            .query_def(&key)
            .ok_or_else(|| ApiError::not_found(format!("query {key}")))?;
        let schema = index.schema();
        let mut needed: BTreeSet<&str> = BTreeSet::new();
        for condition in &def.filter.conditions {
            needed.insert(condition.property.as_str());
        }
        for sort in &def.sorts {
            needed.insert(sort.property.as_str());
        }
        let evaluator = Evaluator::new(index, space_timezone(index), OffsetDateTime::now_utc());
        let rows: Vec<thing_core::model::ObjectSummary> = def
            .types
            .iter()
            .flat_map(|type_key| evaluator.summaries(type_key, &needed))
            .collect();
        let matched = query::apply(&def.filter, &def.sorts, &rows, &schema);
        let total = matched.len();
        let projection = Projection::new(index, &members);
        let empty_view = thing_core::model::initial_view();
        let page: Vec<Value> = matched
            .iter()
            .skip(offset)
            .take(limit)
            .map(|summary| {
                let type_def = index
                    .type_def(&summary.type_key)
                    .expect("a summary names a loaded type");
                serde_json::to_value(projection.summary_json(type_def, &empty_view, summary))
                    .expect("a row serializes")
            })
            .collect();
        Ok(json!({
            "query": def,
            "total": total,
            "offset": offset,
            "limit": limit,
            "has_more": offset + page.len() < total,
            "objects": page,
        }))
    })?;
    Ok(Json(body))
}

fn empty_filter() -> Filter {
    Filter {
        op: FilterOp::And,
        conditions: Vec::new(),
    }
}

/// Runs the core query validation and turns its errors into one `422`.
fn validated(index: &SpaceIndex, def: &QueryDef) -> Result<(), ApiError> {
    let schema = index.schema();
    let errors = validate::validate_query(&schema, def);
    if errors.is_empty() {
        Ok(())
    } else {
        Err(ApiError::validation_all(errors))
    }
}
