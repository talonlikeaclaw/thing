//! How a value, a table row and an object leave the API as JSON.
//!
//! Every value leaves as `{value, label}`: `value` is what a query compares and
//! what frontmatter stores, `label` is what a table cell shows. The client
//! therefore never re-derives an option's name, a relation's title, a member's
//! name or a checkbox's spelling from the raw value.

use std::collections::BTreeMap;

use serde::Serialize;
use serde_json::{Map, Value as Json, json};
use thing_core::compute::Evaluator;
use thing_core::index::SpaceIndex;
use thing_core::model::{
    ObjectDoc, ObjectSummary, PropertyDef, PropertyFormat, TITLE_KEY, TypeDef, Value, ViewDef,
};
use thing_core::schedule::{self, TimeZone};
use thing_core::validate;
use thing_core::value;
use time::OffsetDateTime;
use uuid::Uuid;

/// Account ids to display names, resolved once per request from the accounts
/// database: the index stays account-free and never holds one of these.
pub type MemberNames = BTreeMap<String, String>;

/// One row of a type's table.
#[derive(Debug, Serialize)]
pub struct SummaryJson {
    pub id: Uuid,
    #[serde(rename = "type")]
    pub type_key: String,
    pub title: String,
    /// The record's glyph; absent when it has none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon: Option<String>,
    /// The record's cover attachment; absent when it has none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cover: Option<String>,
    /// The cover's focal point; absent means the centre.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cover_position: Option<String>,
    pub rev: u64,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
    /// The type's view columns, minus `title`: an unset value is an absent key.
    pub values: Map<String, Json>,
    pub missing_relations: Vec<Uuid>,
    /// Timing for a scheduled type; absent on every other type.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub schedule: Option<ScheduleJson>,
}

/// One object, whole: every property it holds, its body, and its timestamps.
#[derive(Debug, Serialize)]
pub struct ObjectJson {
    pub id: Uuid,
    #[serde(rename = "type")]
    pub type_key: String,
    pub title: String,
    /// The record's glyph; absent when it has none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon: Option<String>,
    /// The record's cover attachment; absent when it has none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cover: Option<String>,
    /// The cover's focal point; absent means the centre.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cover_position: Option<String>,
    pub rev: u64,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
    pub created_by: Uuid,
    pub updated_by: Uuid,
    #[serde(
        with = "time::serde::rfc3339::option",
        skip_serializing_if = "Option::is_none"
    )]
    pub trashed_at: Option<OffsetDateTime>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trashed_from: Option<String>,
    pub properties: Map<String, Json>,
    pub body: String,
    pub missing_relations: Vec<Uuid>,
    /// Timing for a scheduled type; absent on every other type.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub schedule: Option<ScheduleJson>,
}

/// A scheduled record's derived timing, as every surface reads it.
#[derive(Debug, Serialize)]
pub struct ScheduleJson {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub due_date: Option<String>,
    pub status: schedule::DueStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub days_until_due: Option<i64>,
    #[serde(
        with = "time::serde::rfc3339::option",
        skip_serializing_if = "Option::is_none"
    )]
    pub completed_at: Option<OffsetDateTime>,
}

impl ScheduleJson {
    fn of(state: schedule::ScheduleState) -> Self {
        Self {
            due_date: state.due_date.map(|date| date.to_string()),
            status: state.status,
            days_until_due: state.days_until_due,
            completed_at: state.last_completed_at,
        }
    }
}

/// The keys a row carries: the view's columns, in display order, then the
/// structural fields its renderer needs (`group_by`, `cover`, `date_property`),
/// without the title column, which is a field of its own. Duplicates collapse,
/// so a field that is both a column and the board lane is carried once.
pub fn value_columns(view: &ViewDef) -> Vec<&str> {
    let mut keys: Vec<&str> = Vec::new();
    for key in view
        .columns
        .iter()
        .chain(view.group_by.iter())
        .chain(view.row_property.iter())
        .chain(view.column_property.iter())
        .chain(view.metric.iter().map(|metric| &metric.property))
        .chain(view.parent_property.iter())
        .chain(view.end_date_property.iter())
        .chain(view.cover.iter())
        .chain(view.date_property.iter())
    {
        if key != TITLE_KEY && !keys.contains(&key.as_str()) {
            keys.push(key.as_str());
        }
    }
    keys
}

/// One request's projection context: the space zone resolved once, and one
/// clock reading shared by every row it renders.
pub struct Projection<'a> {
    index: &'a SpaceIndex,
    members: &'a MemberNames,
    timezone: TimeZone,
    now: OffsetDateTime,
    evaluator: Evaluator<'a>,
}

impl<'a> Projection<'a> {
    pub fn new(index: &'a SpaceIndex, members: &'a MemberNames) -> Self {
        let timezone = space_timezone(index);
        let now = OffsetDateTime::now_utc();
        let evaluator = Evaluator::new(index, timezone.clone(), now);
        Self {
            index,
            members,
            timezone,
            now,
            evaluator,
        }
    }

    /// One table row, with the labels its cells show.
    pub fn summary_json(
        &self,
        def: &TypeDef,
        view: &ViewDef,
        summary: &ObjectSummary,
    ) -> SummaryJson {
        let values = value_columns(view)
            .into_iter()
            .filter_map(|key| {
                summary.properties.get(key).map(|value| {
                    (
                        key.to_owned(),
                        value_json(self.index, self.members, key, value),
                    )
                })
            })
            .collect();
        SummaryJson {
            id: summary.id,
            type_key: summary.type_key.clone(),
            title: summary.title.clone(),
            icon: summary.icon.clone(),
            cover: summary.cover.clone(),
            cover_position: summary.cover_position.clone(),
            rev: summary.rev,
            updated_at: summary.updated_at,
            values,
            missing_relations: self
                .index
                .object(summary.id)
                .map(|doc| missing_relations(self.index, doc))
                .unwrap_or_default(),
            schedule: self.index.object(summary.id).and_then(|doc| {
                schedule::state(def, doc, &self.timezone, self.now).map(ScheduleJson::of)
            }),
        }
    }

    /// One object, whole. Every key it holds is rendered, including one a type
    /// no longer lists: a value on disk is never dropped from a response.
    pub fn object_json(&self, doc: &ObjectDoc) -> ObjectJson {
        let def = self.index.type_def(&doc.type_key);
        let ordered = ordered_keys(self.index, def, doc);
        let computed = self.evaluator.values(doc);
        let computed_keys: std::collections::BTreeSet<&str> = def
            .map(|def| {
                def.properties
                    .iter()
                    .filter(|member| {
                        self.index
                            .property_def(&member.key)
                            .is_some_and(PropertyDef::is_computed)
                    })
                    .map(|member| member.key.as_str())
                    .collect()
            })
            .unwrap_or_default();
        let properties = ordered
            .iter()
            .filter_map(|key| {
                if computed_keys.contains(key.as_str()) {
                    return computed.get(key).map(|value| {
                        (
                            key.clone(),
                            value_json(self.index, self.members, key, value),
                        )
                    });
                }
                doc.properties.get(key).map(|value| {
                    (
                        key.clone(),
                        value_json(self.index, self.members, key, value),
                    )
                })
            })
            .collect();
        ObjectJson {
            id: doc.id,
            type_key: doc.type_key.clone(),
            title: doc.title.clone(),
            icon: doc.icon.clone(),
            cover: doc.cover.clone(),
            cover_position: doc.cover_position.clone(),
            rev: doc.rev,
            created_at: doc.created_at,
            updated_at: doc.updated_at,
            created_by: doc.created_by,
            updated_by: doc.updated_by,
            trashed_at: doc.trashed_at,
            trashed_from: doc.trashed_from.clone(),
            properties,
            body: doc.body.clone(),
            missing_relations: missing_relations(self.index, doc),
            schedule: def
                .and_then(|def| schedule::state(def, doc, &self.timezone, self.now))
                .map(ScheduleJson::of),
        }
    }
}

/// The space zone, or UTC when `space.yml` names one that does not resolve.
pub fn space_timezone(index: &SpaceIndex) -> TimeZone {
    schedule::resolve_timezone(&index.meta().timezone)
        .unwrap_or_else(|_| schedule::resolve_timezone("UTC").expect("UTC is a zone"))
}

/// One object, whole, through a fresh projection.
pub fn object_json(index: &SpaceIndex, members: &MemberNames, doc: &ObjectDoc) -> ObjectJson {
    Projection::new(index, members).object_json(doc)
}

/// The object's keys: its type's properties in display order first, then any
/// key the type does not list, so a leftover value is still shown.
fn ordered_keys(index: &SpaceIndex, def: Option<&TypeDef>, doc: &ObjectDoc) -> Vec<String> {
    let mut keys: Vec<String> = Vec::with_capacity(doc.properties.len());
    if let Some(def) = def {
        for member in &def.properties {
            let computed = index
                .property_def(&member.key)
                .is_some_and(PropertyDef::is_computed);
            if computed || doc.properties.contains_key(&member.key) {
                keys.push(member.key.clone());
            }
        }
        if def.schedule {
            for key in schedule::SCHEDULE_KEYS {
                if doc.properties.contains_key(key) {
                    keys.push(key.to_owned());
                }
            }
        }
    }
    for key in doc.properties.keys() {
        if !keys.iter().any(|known| known == key) {
            keys.push(key.clone());
        }
    }
    keys
}

/// The relation targets this object points at that the space does not hold.
fn missing_relations(index: &SpaceIndex, doc: &ObjectDoc) -> Vec<Uuid> {
    validate::missing_relations(&index.schema(), doc)
}

/// One value with its label.
pub fn value_json(index: &SpaceIndex, members: &MemberNames, key: &str, value: &Value) -> Json {
    let Some(def) = index.property_def(key) else {
        return json!({ "value": value::to_json(value), "label": value::plain(value) });
    };
    match def.format {
        PropertyFormat::Select => match value {
            Value::Text(option) => json!({
                "value": value::to_json(value),
                "label": option_label(def, option),
            }),
            _ => json!({ "value": value::to_json(value), "label": value::plain(value) }),
        },
        PropertyFormat::MultiSelect => match value {
            Value::List(options) => json!({
                "value": value::to_json(value),
                "label": options
                    .iter()
                    .map(|option| option_label(def, option))
                    .collect::<Vec<_>>()
                    .join(", "),
            }),
            _ => json!({ "value": value::to_json(value), "label": value::plain(value) }),
        },
        PropertyFormat::Relation => relation_json(index, members, def, value),
        PropertyFormat::Member => member_json(value, members),
        PropertyFormat::File | PropertyFormat::Image => match value {
            Value::Text(path) => json!({
                "value": value::to_json(value),
                "label": attachment_label(path),
            }),
            _ => json!({ "value": value::to_json(value), "label": value::plain(value) }),
        },
        PropertyFormat::Attachments => match value {
            Value::List(paths) => json!({
                "value": value::to_json(value),
                "label": attachments_label(paths),
            }),
            _ => json!({ "value": value::to_json(value), "label": value::plain(value) }),
        },
        PropertyFormat::List => match value {
            Value::List(items) => json!({
                "value": value::to_json(value),
                "label": items.join(", "),
            }),
            _ => json!({ "value": value::to_json(value), "label": value::plain(value) }),
        },
        _ => json!({ "value": value::to_json(value), "label": value::plain(value) }),
    }
}

/// A relation value: the ids it stores, the titles they name, and whether any
/// target is gone. A missing target keeps its id as its label — it is surfaced,
/// never dropped.
fn relation_json(
    index: &SpaceIndex,
    members: &MemberNames,
    def: &PropertyDef,
    value: &Value,
) -> Json {
    let schema = index.schema();
    let mut missing = false;
    let labels: Vec<String> = relation_ids(value)
        .map(|target| match Uuid::parse_str(target) {
            Ok(id) => match schema.object(id) {
                Some(doc) => doc.title.clone(),
                None => {
                    missing = true;
                    target.to_owned()
                }
            },
            Err(_) => {
                missing = true;
                target.to_owned()
            }
        })
        .collect();
    let mut body = json!({
        "value": value::to_json(value),
        "label": labels.join(", "),
        "missing": missing,
    });
    if let Some(targets) = preview_targets(index, members, def, value) {
        body["targets"] = targets;
    }
    body
}

/// The preview text beside each live target, when the property names one. A
/// target whose preview value is unset reads as an empty text; a missing target
/// stays out and is reported by `label` exactly as before.
fn preview_targets(
    index: &SpaceIndex,
    members: &MemberNames,
    def: &PropertyDef,
    value: &Value,
) -> Option<Json> {
    let preview = def.preview.as_deref()?;
    let target_type = def.target_type.as_deref()?;
    let target_def = index.type_def(target_type)?;
    if !target_def.has_property(preview) {
        return None;
    }
    let preview_def = index.property_def(preview)?;
    if preview_def.is_computed() || preview_def.format == PropertyFormat::Relation {
        return None;
    }
    let schema = index.schema();
    let targets: Vec<Json> = relation_ids(value)
        .filter_map(|target| Uuid::parse_str(target).ok())
        .filter_map(|id| {
            let doc = schema.object(id)?;
            let text = doc
                .properties
                .get(preview)
                .map_or_else(String::new, |value| {
                    value_json(index, members, preview, value)["label"]
                        .as_str()
                        .unwrap_or_default()
                        .to_owned()
                });
            Some(json!({ "id": id, "text": text }))
        })
        .collect();
    Some(json!(targets))
}

fn relation_ids(value: &Value) -> impl Iterator<Item = &str> {
    let ids: Vec<&str> = match value {
        Value::Text(id) => vec![id.as_str()],
        Value::List(ids) => ids.iter().map(String::as_str).collect(),
        _ => Vec::new(),
    };
    ids.into_iter()
}

/// A member value: the ids it stores, the names they resolve to, and whether
/// any id is not a current member. A removed member keeps their id as the
/// label's fallback, exactly as a dangling relation keeps its target id.
fn member_json(value: &Value, members: &MemberNames) -> Json {
    let mut missing = false;
    let labels: Vec<String> = relation_ids(value)
        .map(|id| match members.get(id) {
            Some(name) => name.clone(),
            None => {
                missing = true;
                format!("Unknown member {id}")
            }
        })
        .collect();
    json!({
        "value": value::to_json(value),
        "label": labels.join(", "),
        "missing": missing,
    })
}

/// An option's display name, or its key when the property does not define it —
/// a value whose option was removed still reads as itself.
fn option_label(def: &PropertyDef, option: &str) -> String {
    def.options
        .iter()
        .find(|known| known.key == option)
        .map_or_else(|| option.to_owned(), |known| known.name.clone())
}

/// The file name a file or image value shows; the path itself stays the value.
fn attachment_label(path: &str) -> String {
    std::path::Path::new(path)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or(path)
        .to_owned()
}

/// An attachments value: one name for one file, a count for a collection.
fn attachments_label(paths: &[String]) -> String {
    match paths {
        [] => String::new(),
        [path] => attachment_label(path),
        [_, _, ..] => format!("{} files", paths.len()),
    }
}

/// A value as one line of text, for the formats that have no label of their own.
#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use thing_core::model::{
        Direction, EmptyPlacement, Filter, FilterOp, OptionDef, Sort, TypeProperty, ViewDef,
        ViewKind,
    };

    use super::*;

    fn property(key: &str, format: PropertyFormat) -> PropertyDef {
        PropertyDef {
            key: key.to_owned(),
            name: key.to_owned(),
            format,
            options: Vec::new(),
            target_type: None,
            multi: false,
            target_filter: None,
            one_to_one: false,
            compute: None,
            display: None,
            validation: None,
            preview: None,
        }
    }

    fn select_property() -> PropertyDef {
        PropertyDef {
            options: vec![OptionDef {
                key: "todo".to_owned(),
                name: "To do".to_owned(),
                color: "amber".to_owned(),
            }],
            ..property("status", PropertyFormat::Select)
        }
    }

    #[test]
    fn a_select_value_carries_the_option_display_name() {
        let index = index_of(&[select_property()]);
        assert_eq!(
            value_json(
                &index,
                &MemberNames::new(),
                "status",
                &Value::Text("todo".to_owned())
            ),
            json!({ "value": "todo", "label": "To do" })
        );
        // An option the property does not define reads as its own key.
        assert_eq!(
            value_json(
                &index,
                &MemberNames::new(),
                "status",
                &Value::Text("gone".to_owned())
            ),
            json!({ "value": "gone", "label": "gone" })
        );
    }

    #[test]
    fn a_file_value_labels_the_file_name_and_keeps_the_path() {
        let index = index_of(&[property("guide", PropertyFormat::File)]);
        let path = format!("files/{}/care-guide.pdf", "a".repeat(64));
        assert_eq!(
            value_json(
                &index,
                &MemberNames::new(),
                "guide",
                &Value::Text(path.clone())
            ),
            json!({ "value": path, "label": "care-guide.pdf" })
        );
    }

    #[test]
    fn an_attachments_value_labels_a_name_or_a_count() {
        let index = index_of(&[property("photos", PropertyFormat::Attachments)]);
        let one = format!("files/{}/monstera.png", "a".repeat(64));
        let two = format!("files/{}/fern.jpg", "b".repeat(64));
        assert_eq!(
            value_json(
                &index,
                &MemberNames::new(),
                "photos",
                &Value::List(Vec::new())
            ),
            json!({ "value": [], "label": "" })
        );
        assert_eq!(
            value_json(
                &index,
                &MemberNames::new(),
                "photos",
                &Value::List(vec![one.clone()])
            ),
            json!({ "value": [one.clone()], "label": "monstera.png" })
        );
        assert_eq!(
            value_json(
                &index,
                &MemberNames::new(),
                "photos",
                &Value::List(vec![one.clone(), two.clone()])
            ),
            json!({ "value": [one, two], "label": "2 files" })
        );
    }

    /// A space holding one property definition and no objects at all.
    fn index_of(properties: &[PropertyDef]) -> SpaceIndex {
        let dir = tempfile::tempdir().expect("a temporary space");
        let meta = thing_core::model::SpaceMeta {
            id: Uuid::now_v7(),
            name: "Garden".to_owned(),
            icon: None,
            accent: None,
            timezone: "UTC".to_owned(),
            daily_type: None,
            created_at: OffsetDateTime::now_utc(),
            members: Vec::new(),
        };
        let store = thing_core::store::fs::FsSpaceStore::create(dir.path(), &meta)
            .expect("creates the space");
        for def in properties {
            thing_core::store::SpaceStore::save_property(&store, def, None).expect("property");
        }
        SpaceIndex::rebuild_from_disk(&store).expect("index")
    }

    /// A space with a target record and a relation whose property previews its room.
    fn preview_index() -> (SpaceIndex, Uuid) {
        let dir = tempfile::tempdir().expect("a temporary space");
        let meta = thing_core::model::SpaceMeta {
            id: Uuid::now_v7(),
            name: "Garden".to_owned(),
            icon: None,
            accent: None,
            timezone: "UTC".to_owned(),
            daily_type: None,
            created_at: OffsetDateTime::now_utc(),
            members: Vec::new(),
        };
        let store = thing_core::store::fs::FsSpaceStore::create(dir.path(), &meta)
            .expect("creates the space");
        let room = property("room", PropertyFormat::Text);
        let mut parent = property("parent", PropertyFormat::Relation);
        parent.target_type = Some("plant".to_owned());
        parent.preview = Some("room".to_owned());
        thing_core::store::SpaceStore::save_property(&store, &room, None).expect("room");
        thing_core::store::SpaceStore::save_property(&store, &parent, None).expect("parent");
        let def = TypeDef {
            key: "plant".to_owned(),
            name: "Plant".to_owned(),
            name_plural: "Plants".to_owned(),
            icon: None,
            description: String::new(),
            schedule: false,
            schedule_labels: Default::default(),
            properties: ["room", "parent"]
                .into_iter()
                .map(|key| TypeProperty {
                    key: key.to_owned(),
                    required: false,
                    featured: false,
                    default: None,
                })
                .collect(),
            views: vec![table_view(&["room", "parent"])],
            default_view: "all".to_owned(),
            layout: None,
        };
        thing_core::store::SpaceStore::save_type(&store, &def, None).expect("type");
        let target_id = Uuid::now_v7();
        let target = ObjectDoc {
            id: target_id,
            type_key: "plant".to_owned(),
            title: "Monstera".to_owned(),
            icon: None,
            cover: None,
            cover_position: None,
            rev: 1,
            created_at: OffsetDateTime::UNIX_EPOCH,
            updated_at: OffsetDateTime::UNIX_EPOCH,
            created_by: Uuid::now_v7(),
            updated_by: Uuid::now_v7(),
            trashed_at: None,
            trashed_from: None,
            properties: BTreeMap::from([("room".to_owned(), Value::Text("Kitchen".to_owned()))]),
            body: String::new(),
        };
        let path = thing_core::store::SpaceStore::new_object_path(&store, "plant", "Monstera")
            .expect("object path");
        thing_core::store::SpaceStore::save_object(&store, &path, &target, None).expect("target");
        let index = SpaceIndex::rebuild_from_disk(&store).expect("index");
        (index, target_id)
    }

    /// The type's default table view: title first, then every column given.
    fn table_view(columns: &[&str]) -> ViewDef {
        ViewDef {
            key: "all".to_owned(),
            name: "All".to_owned(),
            kind: ViewKind::Table,
            sorts: vec![Sort {
                property: "updated_at".to_owned(),
                direction: Direction::Desc,
                empty: EmptyPlacement::End,
            }],
            filter: Filter {
                op: FilterOp::And,
                conditions: Vec::new(),
            },
            columns: std::iter::once(TITLE_KEY.to_owned())
                .chain(columns.iter().map(|key| (*key).to_owned()))
                .collect(),
            widths: BTreeMap::new(),
            group_by: None,
            cover: None,
            date_property: None,
            footer: None,
            footer_hidden: Vec::new(),
            footer_summary: BTreeMap::new(),
            rules: Vec::new(),
            row_height: None,
            pinned: None,
            row_property: None,
            column_property: None,
            metric: None,
            parent_property: None,
            end_date_property: None,
        }
    }

    /// A summary of one object of a type whose view shows every property given.
    fn summary(properties: &BTreeMap<String, Value>, columns: &[&str]) -> (TypeDef, ObjectSummary) {
        let def = TypeDef {
            key: "plant".to_owned(),
            name: "Plant".to_owned(),
            name_plural: "Plants".to_owned(),
            icon: None,
            description: String::new(),
            schedule: false,
            schedule_labels: Default::default(),
            properties: columns
                .iter()
                .map(|key| TypeProperty {
                    key: (*key).to_owned(),
                    required: false,
                    featured: false,
                    default: None,
                })
                .collect(),
            views: vec![table_view(columns)],
            default_view: "all".to_owned(),
            layout: None,
        };
        let summary = ObjectSummary {
            id: Uuid::now_v7(),
            type_key: "plant".to_owned(),
            title: "Monstera".to_owned(),
            icon: None,
            cover: None,
            cover_position: None,
            rev: 1,
            updated_at: OffsetDateTime::UNIX_EPOCH,
            properties: properties.clone(),
        };
        (def, summary)
    }

    #[test]
    fn a_row_carries_its_view_columns_and_leaves_unset_ones_out() {
        let index = index_of(&[property("room", PropertyFormat::Text)]);
        let (def, summary) = summary(
            &BTreeMap::from([
                ("room".to_owned(), Value::Text("kitchen".to_owned())),
                ("hidden".to_owned(), Value::Text("x".to_owned())),
            ]),
            &["room", "watering"],
        );
        let view = def.default_view().expect("the default view");
        let json = serde_json::to_value(
            Projection::new(&index, &MemberNames::new()).summary_json(&def, view, &summary),
        )
        .expect("json");
        assert_eq!(json["title"], "Monstera");
        assert_eq!(
            json["values"]["room"],
            json!({ "value": "kitchen", "label": "kitchen" })
        );
        assert_eq!(
            json["values"].get("watering"),
            None,
            "an unset value is an absent key"
        );
        assert_eq!(
            json["values"].get("hidden"),
            None,
            "a column the view does not show is not in the row"
        );
        assert!(
            json.get("schedule").is_none(),
            "an unscheduled type carries no schedule"
        );
    }

    #[test]
    fn a_relation_value_reports_a_missing_target_instead_of_dropping_it() {
        let index = index_of(&[property("related", PropertyFormat::Relation)]);
        let target = Uuid::now_v7().to_string();
        assert_eq!(
            value_json(
                &index,
                &MemberNames::new(),
                "related",
                &Value::Text(target.clone())
            ),
            json!({ "value": target, "label": target, "missing": true })
        );
    }

    #[test]
    fn a_relation_with_a_preview_carries_the_target_text() {
        let (index, target_id) = preview_index();
        assert_eq!(
            value_json(
                &index,
                &MemberNames::new(),
                "parent",
                &Value::Text(target_id.to_string())
            ),
            json!({
                "value": target_id.to_string(),
                "label": "Monstera",
                "missing": false,
                "targets": [{ "id": target_id.to_string(), "text": "Kitchen" }],
            })
        );
    }

    #[test]
    fn a_member_value_labels_the_name_and_reports_a_stranger() {
        let mut caretaker = property("caretaker", PropertyFormat::Member);
        caretaker.multi = true;
        let index = index_of(&[caretaker]);
        let known = Uuid::from_u128(7);
        let gone = Uuid::from_u128(8);
        let members: MemberNames = [(known.to_string(), "Ada Lovelace".to_owned())]
            .into_iter()
            .collect();
        assert_eq!(
            value_json(
                &index,
                &members,
                "caretaker",
                &Value::List(vec![known.to_string(), gone.to_string()])
            ),
            json!({
                "value": [known.to_string(), gone.to_string()],
                "label": format!("Ada Lovelace, Unknown member {gone}"),
                "missing": true,
            })
        );
        assert_eq!(
            value_json(
                &index,
                &members,
                "caretaker",
                &Value::Text(known.to_string())
            ),
            json!({ "value": known.to_string(), "label": "Ada Lovelace", "missing": false })
        );
    }

    #[test]
    fn a_schedule_projection_omits_what_it_does_not_know() {
        let done = ScheduleJson::of(schedule::ScheduleState {
            due_date: None,
            status: schedule::DueStatus::Done,
            days_until_due: None,
            last_completed_at: Some(OffsetDateTime::UNIX_EPOCH),
        });
        assert_eq!(
            serde_json::to_value(done).expect("json"),
            json!({ "status": "done", "completed_at": "1970-01-01T00:00:00Z" })
        );

        let overdue = ScheduleJson::of(schedule::ScheduleState {
            due_date: Some("2026-10-19".parse().expect("a date")),
            status: schedule::DueStatus::Overdue,
            days_until_due: Some(-2),
            last_completed_at: None,
        });
        assert_eq!(
            serde_json::to_value(overdue).expect("json"),
            json!({ "due_date": "2026-10-19", "status": "overdue", "days_until_due": -2 })
        );
    }

    #[test]
    fn numbers_read_without_a_trailing_zero() {
        assert_eq!(value::plain(&Value::Number(7.0)), "7");
        assert_eq!(value::plain(&Value::Number(7.5)), "7.5");
        assert_eq!(
            value::plain(&Value::List(vec!["a".to_owned(), "b".to_owned()])),
            "a, b"
        );
        assert_eq!(value::plain(&Value::Bool(true)), "true");
    }
}
