//! HTTP coverage for the M10 view kinds, layout, relation previews and queries.

use axum::http::StatusCode;
use serde_json::{Value, json};
use thing_core::store::query_path;

use super::*;

/// Adds the properties the M10 view kinds need to the Garden type.
async fn m10_type(server: &Server, cookie: &str, space: &str) {
    for (body, key) in [
        (json!({ "name": "Height", "format": "number" }), "height"),
        (
            json!({ "name": "Planted on", "format": "date" }),
            "planted_on",
        ),
        (
            json!({ "name": "Harvested on", "format": "date" }),
            "harvested_on",
        ),
        (
            json!({
                "name": "Parent",
                "format": "relation",
                "target_type": "plant",
                "preview": "room"
            }),
            "parent",
        ),
    ] {
        let reply = server
            .call(
                "POST",
                &format!("/api/spaces/{space}/properties"),
                Some(body),
                Some(cookie),
            )
            .await;
        assert_eq!(reply.status, StatusCode::CREATED, "{:?}", reply.body);
        assert_eq!(reply.body["key"], key);
    }
    let patched = server
        .call(
            "PATCH",
            &format!("/api/spaces/{space}/types/plant"),
            Some(json!({
                "properties": [
                    { "key": "room", "featured": true },
                    { "key": "height" },
                    { "key": "planted_on" },
                    { "key": "harvested_on" },
                    { "key": "parent" }
                ]
            })),
            Some(cookie),
        )
        .await;
    assert_eq!(patched.status, StatusCode::OK, "{:?}", patched.body);
}

#[test]
fn the_m10_view_kinds_round_trip_through_the_api() {
    let server = server();
    let runtime = tokio::runtime::Runtime::new().expect("a runtime");
    runtime.block_on(async {
        let owner = server.register("m10-views@example.com", None).await;
        let cookie = cookie_of(&owner).to_owned();
        let garden = garden(&server, &cookie).await;
        m10_type(&server, &cookie, &garden.space).await;
        let views = format!("/api/spaces/{}/types/plant/views", garden.space);

        let list = server
            .call(
                "POST",
                &views,
                Some(json!({
                    "name": "This week",
                    "kind": "list",
                    "columns": ["title", "room"],
                    "group_by": "room",
                    "row_height": "relaxed",
                    "rules": [{
                        "when": { "op": "and", "conditions": [] },
                        "tone": "danger"
                    }]
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(list.status, StatusCode::CREATED, "{:?}", list.body);
        let this_week = view(&list.body, "this_week");
        assert_eq!(this_week["kind"], "list");
        assert_eq!(this_week["columns"], json!(["title", "room"]));
        assert_eq!(this_week["group_by"], "room");
        assert_eq!(this_week["row_height"], "relaxed");
        assert_eq!(this_week["rules"][0]["tone"], "danger");

        let pivot = server
            .call(
                "POST",
                &views,
                Some(json!({
                    "name": "Rooms",
                    "kind": "pivot",
                    "row_property": "room",
                    "metric": { "kind": "sum", "property": "height" }
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(pivot.status, StatusCode::CREATED, "{:?}", pivot.body);
        let rooms = view(&pivot.body, "rooms");
        assert_eq!(rooms["kind"], "pivot");
        assert_eq!(rooms["columns"], json!([]));
        assert_eq!(rooms["row_property"], "room");
        assert_eq!(rooms["metric"]["kind"], "sum");
        assert_eq!(rooms["metric"]["property"], "height");

        let tree = server
            .call(
                "POST",
                &views,
                Some(json!({
                    "name": "Family",
                    "kind": "tree",
                    "columns": ["title", "room"],
                    "parent_property": "parent"
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(tree.status, StatusCode::CREATED, "{:?}", tree.body);
        let family = view(&tree.body, "family");
        assert_eq!(family["kind"], "tree");
        assert_eq!(family["parent_property"], "parent");

        let timeline = server
            .call(
                "POST",
                &views,
                Some(json!({
                    "name": "Season",
                    "kind": "timeline",
                    "date_property": "planted_on",
                    "end_date_property": "harvested_on",
                    "group_by": "room"
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(timeline.status, StatusCode::CREATED, "{:?}", timeline.body);
        let season = view(&timeline.body, "season");
        assert_eq!(season["kind"], "timeline");
        assert_eq!(season["columns"], json!([]));
        assert_eq!(season["date_property"], "planted_on");
        assert_eq!(season["end_date_property"], "harvested_on");
        assert_eq!(season["group_by"], "room");

        let bad = server
            .call(
                "POST",
                &views,
                Some(json!({ "name": "Bad", "kind": "list", "row_property": "room" })),
                Some(&cookie),
            )
            .await;
        assert_eq!(
            bad.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{:?}",
            bad.body
        );
        assert_eq!(bad.field(), "views.bad.row_property");

        let calendar = server
            .call(
                "POST",
                &views,
                Some(json!({
                    "name": "Cal",
                    "kind": "calendar",
                    "date_property": "planted_on"
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(calendar.status, StatusCode::CREATED, "{:?}", calendar.body);
        let refused = server
            .call(
                "PATCH",
                &format!("{views}/cal"),
                Some(json!({
                    "rules": [{ "when": { "op": "and", "conditions": [] }, "tone": "accent" }]
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(
            refused.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{:?}",
            refused.body
        );
        assert_eq!(refused.field(), "views.cal.rules");

        let guarded = server
            .call(
                "DELETE",
                &format!("/api/spaces/{}/properties/room?force=true", garden.space),
                None,
                Some(&cookie),
            )
            .await;
        assert_eq!(guarded.status, StatusCode::CONFLICT, "{:?}", guarded.body);
        let views = guarded.body["error"]["details"]["views"]
            .as_array()
            .expect("dependent views");
        assert!(views.iter().any(|view| {
            view["type"] == "plant" && view["view"] == "rooms" && view["field"] == "row_property"
        }));

        let guarded = server
            .call(
                "DELETE",
                &format!("/api/spaces/{}/properties/parent?force=true", garden.space),
                None,
                Some(&cookie),
            )
            .await;
        assert_eq!(guarded.status, StatusCode::CONFLICT, "{:?}", guarded.body);
        let views = guarded.body["error"]["details"]["views"]
            .as_array()
            .expect("dependent views");
        assert!(views.iter().any(|view| {
            view["type"] == "plant"
                && view["view"] == "family"
                && view["field"] == "parent_property"
        }));
    });
}

#[test]
fn the_health_read_carries_query_and_preview_problems() {
    let server = server();
    let runtime = tokio::runtime::Runtime::new().expect("a runtime");
    runtime.block_on(async {
        let owner = server.register("m10-health@example.com", None).await;
        let cookie = cookie_of(&owner).to_owned();
        let garden = garden(&server, &cookie).await;
        m10_type(&server, &cookie, &garden.space).await;

        let created = server
            .call(
                "POST",
                &format!("/api/spaces/{}/queries", garden.space),
                Some(json!({
                    "name": "Water",
                    "types": ["plant"],
                    "sorts": [{ "property": "title", "direction": "asc" }]
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(created.status, StatusCode::CREATED, "{:?}", created.body);
        let key = created.body["key"]
            .as_str()
            .expect("a query key")
            .to_owned();

        // Dropping `room` from the type leaves the relation's preview naming it.
        let dropped = server
            .call(
                "PATCH",
                &format!("/api/spaces/{}/types/plant", garden.space),
                Some(json!({ "properties": [] })),
                Some(&cookie),
            )
            .await;
        assert_eq!(dropped.status, StatusCode::OK, "{:?}", dropped.body);

        let space = Uuid::parse_str(&garden.space).expect("an id");
        let handle = server.state.registry.get(space).expect("a loaded space");
        let path = query_path(&key);
        let full = handle.store.space_dir().join(&path);
        let text = std::fs::read_to_string(&full).expect("the query file");
        std::fs::write(&full, text.replace("property: title", "property: room"))
            .expect("rewrites the query");
        handle
            .with_index_mut(|index| index.reload_file(&handle.store, &path))
            .expect("reloads the query");

        let health = server
            .call(
                "GET",
                &format!("/api/spaces/{}/health", garden.space),
                None,
                Some(&cookie),
            )
            .await;
        assert_eq!(health.status, StatusCode::OK, "{:?}", health.body);
        let queries = health.body["query_problems"]
            .as_array()
            .expect("query problems");
        assert!(
            queries
                .iter()
                .any(|problem| { problem["query"] == key.as_str() && problem["field"] == "sorts" })
        );
        let previews = health.body["preview_problems"]
            .as_array()
            .expect("preview problems");
        assert!(
            previews
                .iter()
                .any(|problem| problem["property"] == "parent" && problem["field"] == "preview")
        );
    });
}

#[test]
fn the_type_layout_round_trips_and_clears() {
    let server = server();
    let runtime = tokio::runtime::Runtime::new().expect("a runtime");
    runtime.block_on(async {
        let owner = server.register("m10-layout@example.com", None).await;
        let cookie = cookie_of(&owner).to_owned();
        let garden = garden(&server, &cookie).await;
        let path = format!("/api/spaces/{}/types/plant", garden.space);

        let set = server
            .call(
                "PATCH",
                &path,
                Some(json!({ "layout": { "fields": ["room"] } })),
                Some(&cookie),
            )
            .await;
        assert_eq!(set.status, StatusCode::OK, "{:?}", set.body);
        assert_eq!(set.body["layout"]["fields"], json!(["room"]));

        let ghost = server
            .call(
                "PATCH",
                &path,
                Some(json!({ "layout": { "fields": ["ghost"] } })),
                Some(&cookie),
            )
            .await;
        assert_eq!(
            ghost.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{:?}",
            ghost.body
        );
        assert_eq!(ghost.field(), "layout.fields");

        let cleared = server
            .call(
                "PATCH",
                &path,
                Some(json!({ "layout": null })),
                Some(&cookie),
            )
            .await;
        assert_eq!(cleared.status, StatusCode::OK, "{:?}", cleared.body);
        assert_eq!(cleared.body["layout"], Value::Null);
    });
}

#[test]
fn a_relation_preview_names_each_target_beside_its_title() {
    let server = server();
    let runtime = tokio::runtime::Runtime::new().expect("a runtime");
    runtime.block_on(async {
        let owner = server.register("m10-preview@example.com", None).await;
        let cookie = cookie_of(&owner).to_owned();
        let garden = garden(&server, &cookie).await;
        m10_type(&server, &cookie, &garden.space).await;

        let fern = server
            .call(
                "POST",
                &format!("/api/spaces/{}/objects", garden.space),
                Some(json!({
                    "type": "plant",
                    "title": "Fern",
                    "properties": { "room": "study" }
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(fern.status, StatusCode::CREATED, "{:?}", fern.body);
        let fern_id = fern.body["id"].as_str().expect("an id").to_owned();

        let linked = server
            .call(
                "PATCH",
                &format!("/api/spaces/{}/objects/{}", garden.space, garden.plant),
                Some(json!({ "rev": 1, "properties": { "parent": fern_id } })),
                Some(&cookie),
            )
            .await;
        assert_eq!(linked.status, StatusCode::OK, "{:?}", linked.body);
        let targets = &linked.body["properties"]["parent"]["targets"];
        assert_eq!(targets[0]["id"], fern_id);
        assert_eq!(targets[0]["text"], "Study");

        let refused = server
            .call(
                "PATCH",
                &format!("/api/spaces/{}/properties/parent", garden.space),
                Some(json!({ "preview": "parent" })),
                Some(&cookie),
            )
            .await;
        assert_eq!(
            refused.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{:?}",
            refused.body
        );
        assert_eq!(refused.field(), "preview");

        let cleared = server
            .call(
                "PATCH",
                &format!("/api/spaces/{}/properties/parent", garden.space),
                Some(json!({ "preview": null })),
                Some(&cookie),
            )
            .await;
        assert_eq!(cleared.status, StatusCode::OK, "{:?}", cleared.body);
        let read = server
            .call(
                "GET",
                &format!("/api/spaces/{}/objects/{}", garden.space, garden.plant),
                None,
                Some(&cookie),
            )
            .await;
        assert_eq!(read.status, StatusCode::OK, "{:?}", read.body);
        assert!(read.body["properties"]["parent"].get("targets").is_none());
    });
}

#[test]
fn saved_queries_crud_and_merge_two_types_in_order() {
    let server = server();
    let runtime = tokio::runtime::Runtime::new().expect("a runtime");
    runtime.block_on(async {
        let owner = server.register("m10-queries@example.com", None).await;
        let cookie = cookie_of(&owner).to_owned();
        let garden = garden(&server, &cookie).await;
        let specimen = specimen_type(&server, &cookie, &garden.space).await;
        let fern = server
            .call(
                "POST",
                &format!("/api/spaces/{}/objects", garden.space),
                Some(json!({
                    "type": specimen,
                    "title": "Fern",
                    "properties": { "room": "study" }
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(fern.status, StatusCode::CREATED, "{:?}", fern.body);

        let queries = format!("/api/spaces/{}/queries", garden.space);
        let created = server
            .call(
                "POST",
                &queries,
                Some(json!({
                    "name": "Water this week",
                    "types": ["plant", specimen],
                    "filter": {
                        "op": "and",
                        "conditions": [{ "property": "room", "condition": "equal", "value": "study" }]
                    },
                    "sorts": [{ "property": "title", "direction": "asc" }]
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(created.status, StatusCode::CREATED, "{:?}", created.body);
        assert_eq!(created.body["key"], "water_this_week");

        let listed = server.call("GET", &queries, None, Some(&cookie)).await;
        assert_eq!(listed.status, StatusCode::OK, "{:?}", listed.body);
        assert_eq!(listed.body.as_array().expect("a list").len(), 1);
        assert_eq!(listed.body[0]["key"], "water_this_week");

        let results = server
            .call(
                "GET",
                &format!("{queries}/water_this_week/results"),
                None,
                Some(&cookie),
            )
            .await;
        assert_eq!(results.status, StatusCode::OK, "{:?}", results.body);
        assert_eq!(results.body["query"]["key"], "water_this_week");
        assert_eq!(results.body["total"], 1);
        assert_eq!(results.body["has_more"], false);
        assert_eq!(results.body["objects"][0]["title"], "Fern");
        assert_eq!(results.body["objects"][0]["type"], specimen);
        assert_eq!(results.body["objects"][0]["values"], json!({}));

        let renamed = server
            .call(
                "PATCH",
                &format!("{queries}/water_this_week"),
                Some(json!({ "name": "Water" })),
                Some(&cookie),
            )
            .await;
        assert_eq!(renamed.status, StatusCode::OK, "{:?}", renamed.body);
        assert_eq!(renamed.body["key"], "water_this_week");
        assert_eq!(renamed.body["name"], "Water");

        let duplicate = server
            .call(
                "POST",
                &queries,
                Some(json!({ "name": "Water", "types": ["plant"] })),
                Some(&cookie),
            )
            .await;
        assert_eq!(
            duplicate.status,
            StatusCode::CONFLICT,
            "{:?}",
            duplicate.body
        );

        let bad_type = server
            .call(
                "POST",
                &queries,
                Some(json!({ "name": "Missing", "types": ["ghost"] })),
                Some(&cookie),
            )
            .await;
        assert_eq!(
            bad_type.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{:?}",
            bad_type.body
        );
        assert_eq!(bad_type.field(), "types");

        let bad_sort = server
            .call(
                "POST",
                &queries,
                Some(json!({
                    "name": "Bad sort",
                    "types": ["plant"],
                    "sorts": [{ "property": "room", "direction": "asc" }]
                })),
                Some(&cookie),
            )
            .await;
        assert_eq!(
            bad_sort.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{:?}",
            bad_sort.body
        );
        assert_eq!(bad_sort.field(), "sorts");

        let deleted = server
            .call(
                "DELETE",
                &format!("{queries}/water_this_week"),
                None,
                Some(&cookie),
            )
            .await;
        assert_eq!(deleted.status, StatusCode::NO_CONTENT);
        let gone = server
            .call(
                "GET",
                &format!("{queries}/water_this_week/results"),
                None,
                Some(&cookie),
            )
            .await;
        assert_eq!(gone.status, StatusCode::NOT_FOUND);
    });
}
