//! Byte-for-byte round trips over the hand-written fixtures in `tests/fixtures/`.
//!
//! `serialize ∘ parse` must reproduce each fixture exactly; that is what makes
//! the files on disk stable under a read-modify-write cycle.

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

use thing_core::markdown::{
    parse_object, parse_property, parse_query, parse_revision, parse_space, parse_type,
    serialize_object, serialize_property, serialize_query, serialize_revision, serialize_space,
    serialize_type,
};
use thing_core::model::ObjectDoc;
use thing_core::slug::slugify;
use thing_core::validate::{
    Schema, validate_display, validate_members, validate_query, validate_validation, validate_views,
};

/// Reads `tests/fixtures/<name>` as UTF-8.
fn fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures")
        .join(name);
    fs::read_to_string(&path).unwrap_or_else(|err| panic!("reading {}: {err}", path.display()))
}

/// Every non-directory fixture directly under `tests/fixtures`.
fn fixture_names() -> Vec<String> {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures");
    let mut names: Vec<String> = fs::read_dir(&dir)
        .unwrap_or_else(|err| panic!("reading {}: {err}", dir.display()))
        .map(|entry| entry.expect("readable dir entry").file_name())
        .map(|name| name.to_str().expect("utf-8 fixture name").to_owned())
        .collect();
    names.sort();
    names
}

fn with_prefix(prefix: &str) -> Vec<String> {
    fixture_names()
        .into_iter()
        .filter(|name| name.starts_with(prefix))
        .collect()
}

/// The fixtures written in the version this crate emits; these must round-trip
/// byte for byte.
fn current(names: Vec<String>) -> Vec<String> {
    names
        .into_iter()
        .filter(|name| fixture(name).contains("schema: 9"))
        .collect()
}

/// The fixtures written by M1; they must parse and upgrade on the next write.
fn legacy(names: Vec<String>) -> Vec<String> {
    names
        .into_iter()
        .filter(|name| fixture(name).contains("schema: 1"))
        .collect()
}

/// The fixtures written by M2; they must parse and upgrade on the next write.
fn previous(names: Vec<String>) -> Vec<String> {
    names
        .into_iter()
        .filter(|name| fixture(name).contains("schema: 2"))
        .collect()
}

#[test]
fn object_fixtures_round_trip_byte_for_byte() {
    let names = current(with_prefix("object_"));
    assert_eq!(
        names,
        vec![
            "object_files.md".to_owned(),
            "object_icon.md".to_owned(),
            "object_scheduled.md".to_owned()
        ]
    );
    for name in names {
        let text = fixture(&name);
        let doc: ObjectDoc = parse_object(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        assert_eq!(
            serialize_object(&doc),
            text,
            "{name} is not reproduced byte for byte"
        );
        assert_eq!(
            parse_object(&serialize_object(&doc)).expect("second parse"),
            doc,
            "{name} does not survive a second parse"
        );
    }
}

#[test]
fn an_object_icon_round_trips_and_an_old_record_gains_none() {
    let iconed = parse_object(&fixture("object_icon.md")).expect("the icon fixture parses");
    assert_eq!(iconed.icon.as_deref(), Some("🪴"));
    let old = parse_object(&fixture("object_plant.md")).expect("a schema 1 object parses");
    assert_eq!(old.icon, None);
    let written = serialize_object(&old);
    assert!(written.starts_with("---\nschema: 9\n"), "{written}");
    assert!(!written.contains("\nicon:"), "{written}");

    // A schema-3 record still loads, keeps its meaning, and upgrades on write.
    let three = serialize_object(&iconed).replace("schema: 9", "schema: 3");
    let from_three = parse_object(&three).expect("a schema 3 object parses");
    assert_eq!(from_three, iconed);
    assert!(serialize_object(&from_three).starts_with("---\nschema: 9\n"));
}

#[test]
fn schema_one_object_fixtures_parse_and_upgrade_on_write() {
    let names = legacy(with_prefix("object_"));
    assert_eq!(names.len(), 4, "expected 4 legacy objects, got {names:?}");
    for name in names {
        let text = fixture(&name);
        let doc: ObjectDoc = parse_object(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        let written = serialize_object(&doc);
        assert!(
            written.starts_with("---\nschema: 9\n"),
            "{name} did not upgrade: {written}"
        );
        assert_eq!(
            parse_object(&written).expect("upgraded file parses"),
            doc,
            "{name} changed meaning while upgrading"
        );
    }
}

#[test]
fn schema_two_object_fixtures_parse_and_upgrade_on_write() {
    let names = previous(with_prefix("object_"));
    assert_eq!(names, vec!["object_scheduled_v2.md".to_owned()]);
    for name in names {
        let text = fixture(&name);
        let doc: ObjectDoc = parse_object(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        let written = serialize_object(&doc);
        assert!(
            written.starts_with("---\nschema: 9\n"),
            "{name} did not upgrade: {written}"
        );
        assert_eq!(
            parse_object(&written).expect("upgraded file parses"),
            doc,
            "{name} changed meaning while upgrading"
        );
    }
}

#[test]
fn type_and_property_fixtures_round_trip_byte_for_byte() {
    let types = current(with_prefix("type_"));
    assert_eq!(
        types,
        vec![
            "type_defaults.yml".to_owned(),
            "type_view_depth.yml".to_owned(),
            "type_views.yml".to_owned()
        ]
    );
    for name in types {
        let text = fixture(&name);
        let def = parse_type(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        assert_eq!(
            serialize_type(&def),
            text,
            "{name} is not reproduced byte for byte"
        );
    }

    let properties = current(with_prefix("property_"));
    assert_eq!(
        properties,
        vec![
            "property_amount.yml".to_owned(),
            "property_caretaker.yml".to_owned(),
            "property_code.yml".to_owned(),
            "property_days_since_watered.yml".to_owned(),
            "property_parent.yml".to_owned(),
            "property_photos.yml".to_owned(),
            "property_recurrence.yml".to_owned(),
            "property_related_titles.yml".to_owned(),
            "property_supervisor.yml".to_owned(),
        ]
    );
    for name in properties {
        let text = fixture(&name);
        let def = parse_property(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        assert_eq!(
            serialize_property(&def),
            text,
            "{name} is not reproduced byte for byte"
        );
    }
}

#[test]
fn a_query_fixture_round_trips_byte_for_byte() {
    let text = fixture("queries/water_this_week.yml");
    let def = parse_query(&text).expect("the query fixture parses");
    assert_eq!(def.key, "water_this_week");
    assert_eq!(def.types, vec!["plant".to_owned(), "task".to_owned()]);
    assert_eq!(serialize_query(&def), text);
}

#[test]
fn schema_eight_files_still_parse_and_upgrade_on_write() {
    let type_text = fixture("type_views.yml").replace("schema: 9", "schema: 8");
    let def = parse_type(&type_text).expect("a schema 8 type parses");
    assert_eq!(
        def,
        parse_type(&fixture("type_views.yml")).expect("the schema 9 type")
    );
    assert!(serialize_type(&def).starts_with("schema: 9\n"));

    let property_text = fixture("property_photos.yml").replace("schema: 9", "schema: 8");
    let property = parse_property(&property_text).expect("a schema 8 property parses");
    assert_eq!(
        property,
        parse_property(&fixture("property_photos.yml")).expect("the schema 9 property")
    );
    assert!(serialize_property(&property).starts_with("schema: 9\n"));

    let object_text = fixture("object_icon.md").replace("schema: 9", "schema: 8");
    let doc = parse_object(&object_text).expect("a schema 8 object parses");
    assert_eq!(
        doc,
        parse_object(&fixture("object_icon.md")).expect("the schema 9 object")
    );
    assert!(serialize_object(&doc).starts_with("---\nschema: 9\n"));

    let space_text = fixture("space_rooftop.yml").replace("schema: 9", "schema: 8");
    let meta = parse_space(&space_text).expect("a schema 8 space parses");
    assert_eq!(
        meta,
        parse_space(&fixture("space_rooftop.yml")).expect("the schema 9 space")
    );
    assert!(serialize_space(&meta).starts_with("schema: 9\n"));
}

#[test]
fn a_type_fixture_carries_membership_defaults() {
    use thing_core::model::Value;

    let def = parse_type(&fixture("type_defaults.yml")).expect("the defaults fixture parses");
    let member = |key: &str| {
        def.properties
            .iter()
            .find(|member| member.key == key)
            .unwrap_or_else(|| panic!("{key} is a member"))
    };
    assert_eq!(
        member("room").default,
        Some(Value::Text("study".to_owned()))
    );
    assert!(
        member("room").required,
        "a default satisfies a required member"
    );
    assert_eq!(member("price").default, Some(Value::Number(0.0)));
    assert_eq!(
        member("status").default,
        Some(Value::Text("todo".to_owned()))
    );
    assert_eq!(serialize_type(&def), fixture("type_defaults.yml"));
}

#[test]
fn a_type_fixture_carries_every_new_view_field() {
    use thing_core::model::{Metric, RowHeight, SummaryKind, Tone, ViewKind};

    let def = parse_type(&fixture("type_view_depth.yml")).expect("the view-depth fixture parses");
    assert_eq!(
        def.views.iter().map(|view| view.kind).collect::<Vec<_>>(),
        vec![
            ViewKind::Table,
            ViewKind::List,
            ViewKind::Pivot,
            ViewKind::Tree,
            ViewKind::Timeline
        ]
    );
    let table = &def.views[0];
    assert_eq!(table.group_by.as_deref(), Some("room"));
    assert_eq!(table.row_height, Some(RowHeight::Relaxed));
    assert_eq!(table.pinned, Some(2));
    assert_eq!(table.rules.len(), 1);
    assert_eq!(table.rules[0].tone, Tone::Danger);

    let pivot = &def.views[2];
    assert_eq!(pivot.row_property.as_deref(), Some("room"));
    assert_eq!(pivot.column_property.as_deref(), Some("status"));
    assert_eq!(
        pivot.metric,
        Some(Metric {
            kind: SummaryKind::Sum,
            property: "height".to_owned(),
        })
    );

    assert_eq!(def.views[3].parent_property.as_deref(), Some("parent"));
    assert_eq!(def.views[4].date_property.as_deref(), Some("planted_on"));
    assert_eq!(
        def.views[4].end_date_property.as_deref(),
        Some("harvested_on")
    );
    assert_eq!(
        def.layout,
        Some(thing_core::model::RecordLayout {
            fields: vec![
                "room".to_owned(),
                "watered".to_owned(),
                "height".to_owned(),
                "parent".to_owned()
            ],
        })
    );
}

#[test]
fn schema_one_type_and_property_fixtures_parse_and_upgrade() {
    let types = legacy(with_prefix("type_"));
    assert_eq!(types, vec!["type_plant.yml".to_owned()]);
    for name in types {
        let text = fixture(&name);
        let def = parse_type(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        assert!(serialize_type(&def).starts_with("schema: 9\n"));
    }

    let properties = legacy(with_prefix("property_"));
    assert_eq!(properties.len(), 2, "{properties:?}");
    for name in properties {
        let text = fixture(&name);
        let def = parse_property(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        assert!(serialize_property(&def).starts_with("schema: 9\n"));
    }
}

#[test]
fn schema_two_type_and_property_fixtures_parse_and_upgrade() {
    let types = previous(with_prefix("type_"));
    assert_eq!(types, vec!["type_chore_v2.yml".to_owned()]);
    for name in types {
        let text = fixture(&name);
        let def = parse_type(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        assert_eq!(def.default_view, "all");
        assert_eq!(def.views.len(), 1);
        assert_eq!(def.views[0].key, "all");
        assert_eq!(def.views[0].name, "All");
        assert_eq!(
            def.views[0].columns,
            vec!["title".to_owned(), "due_date".to_owned(), "room".to_owned()]
        );
        assert!(serialize_type(&def).starts_with("schema: 9\n"));
    }

    let properties = previous(with_prefix("property_"));
    assert_eq!(properties, vec!["property_recurrence_v2.yml".to_owned()]);
    for name in properties {
        let text = fixture(&name);
        let def = parse_property(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        assert!(serialize_property(&def).starts_with("schema: 9\n"));
    }
}

#[test]
fn space_fixture_round_trips_byte_for_byte() {
    let names = current(with_prefix("space_"));
    assert_eq!(names, vec!["space_rooftop.yml".to_owned()]);
    for name in names {
        let text = fixture(&name);
        let meta = parse_space(&text).unwrap_or_else(|err| panic!("{name}: {err}"));
        assert_eq!(
            serialize_space(&meta),
            text,
            "{name} is not reproduced byte for byte"
        );
    }
}

#[test]
fn schema_one_space_fixture_parses_and_upgrades() {
    let names = legacy(with_prefix("space_"));
    assert_eq!(names, vec!["space_garden.yml".to_owned()]);
    let text = fixture(&names[0]);
    let meta = parse_space(&text).expect("legacy space parses");
    assert!(serialize_space(&meta).starts_with("schema: 9\n"));
}

#[test]
fn schema_two_space_fixture_parses_and_upgrades() {
    let names = previous(with_prefix("space_"));
    assert_eq!(names, vec!["space_balcony_v2.yml".to_owned()]);
    let text = fixture(&names[0]);
    let meta = parse_space(&text).expect("schema 2 space parses");
    assert!(serialize_space(&meta).starts_with("schema: 9\n"));
}

#[test]
fn schema_three_space_fixture_parses_and_upgrades() {
    let names: Vec<String> = with_prefix("space_")
        .into_iter()
        .filter(|name| fixture(name).contains("schema: 3"))
        .collect();
    assert_eq!(names, vec!["space_balcony.yml".to_owned()]);
    let text = fixture(&names[0]);
    let meta = parse_space(&text).expect("schema 3 space parses");
    assert_eq!(meta.name, "Balcony");
    assert!(serialize_space(&meta).starts_with("schema: 9\n"));
}

#[test]
fn history_fixtures_round_trip_line_by_line() {
    let names = with_prefix("history_");
    assert_eq!(names.len(), 1, "expected 1 history fixture, got {names:?}");
    for name in names {
        let text = fixture(&name);
        let lines: Vec<&str> = text.lines().collect();
        assert_eq!(lines.len(), 4, "{name} line count");
        for line in lines {
            let revision = parse_revision(line).unwrap_or_else(|err| panic!("{name}: {err}"));
            assert_eq!(
                serialize_revision(&revision),
                line,
                "{name} line is not reproduced"
            );
        }
    }
}

/// Every fixture under `invalid/` is refused by the reader or validator that
/// owns its rule, with the offending field named. Object fixtures refuse at
/// parse; a property's `display` and a view's footer are refused by
/// `validate_display` and `validate_views`, because a file can always be
/// hand-edited to carry a field its format does not own.
#[test]
fn invalid_fixtures_are_refused() {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/invalid");
    let mut names: Vec<String> = fs::read_dir(&dir)
        .unwrap_or_else(|err| panic!("reading {}: {err}", dir.display()))
        .map(|entry| entry.expect("readable dir entry").file_name())
        .map(|name| name.to_str().expect("utf-8 fixture name").to_owned())
        .collect();
    names.sort();
    assert_eq!(
        names,
        vec![
            "missing_frontmatter.md".to_owned(),
            "property_display_currency_on_text.yml".to_owned(),
            "property_pattern_on_number.yml".to_owned(),
            "property_pattern_unclosed.yml".to_owned(),
            "query_sort_by_property.yml".to_owned(),
            "schema_10.md".to_owned(),
            "type_calendar_rules.yml".to_owned(),
            "type_default_on_calculated.yml".to_owned(),
            "type_footer_on_calendar.yml".to_owned(),
            "type_layout_ghost.yml".to_owned(),
            "type_pivot_without_row.yml".to_owned(),
            "type_tree_multi_parent.yml".to_owned(),
            "unknown_frontmatter_key.md".to_owned(),
        ]
    );

    use thing_core::model::{ComputeDef, ComputeKind, PropertyDef, PropertyFormat};

    let read = |name: &str| fs::read_to_string(dir.join(name)).expect("readable fixture");
    let object_error = |name: &str| {
        parse_object(&read(name))
            .expect_err("fixture must be refused")
            .to_string()
    };
    assert_eq!(
        object_error("missing_frontmatter.md"),
        "invalid frontmatter: file must begin with a --- line"
    );
    assert_eq!(
        object_error("schema_10.md"),
        "unsupported format version 10"
    );
    let unknown = object_error("unknown_frontmatter_key.md");
    assert!(unknown.contains("unknown field `watered`"), "{unknown}");

    let property = parse_property(&read("property_display_currency_on_text.yml"))
        .expect("the property parses; its display is what is wrong");
    assert_eq!(
        messages(validate_display(&property)),
        vec!["invalid display.currency: belongs to number properties only".to_owned()]
    );

    let numbered = parse_property(&read("property_pattern_on_number.yml"))
        .expect("the property parses; its validation is what is wrong");
    assert_eq!(
        messages(validate_validation(&numbered)),
        vec![
            "invalid validation.pattern: belongs to text, url and email properties only".to_owned()
        ]
    );

    let unclosed = parse_property(&read("property_pattern_unclosed.yml"))
        .expect("the property parses; its pattern is what is wrong");
    let refusal = messages(validate_validation(&unclosed));
    assert_eq!(refusal.len(), 1, "{refusal:?}");
    assert!(
        refusal[0].starts_with("invalid validation.pattern: "),
        "{refusal:?}"
    );

    let def = parse_type(&read("type_footer_on_calendar.yml"))
        .expect("the type parses; its calendar's footer is what is wrong");
    let types = BTreeMap::new();
    let properties = BTreeMap::new();
    let objects = BTreeMap::new();
    let trash = BTreeMap::new();
    let schedule_properties = thing_core::schedule::schedule_property_defs();
    let schema = Schema {
        types: &types,
        properties: &properties,
        schedule_properties: &schedule_properties,
        objects: &objects,
        trash: &trash,
    };
    assert_eq!(
        messages(validate_views(&schema, &def)),
        vec!["invalid views.watering.footer: belongs to table views only".to_owned()]
    );

    // A calendar owns no rules; its date property is sound.
    let def = parse_type(&read("type_calendar_rules.yml"))
        .expect("the type parses; its calendar's rules are what is wrong");
    let date = PropertyDef {
        key: "watered".to_owned(),
        name: "Watered".to_owned(),
        format: PropertyFormat::Date,
        options: Vec::new(),
        target_type: None,
        multi: false,
        target_filter: None,
        one_to_one: false,
        compute: None,
        display: None,
        validation: None,
        preview: None,
    };
    let types = BTreeMap::new();
    let properties = BTreeMap::from([("watered".to_owned(), date)]);
    let schema = Schema {
        types: &types,
        properties: &properties,
        schedule_properties: &schedule_properties,
        objects: &objects,
        trash: &trash,
    };
    assert_eq!(
        messages(validate_views(&schema, &def)),
        vec![
            "invalid views.watering.rules: belongs to table, board, gallery, list and tree views only"
                .to_owned()
        ]
    );

    // A pivot without a row property is reported and the type still loads.
    let def = parse_type(&read("type_pivot_without_row.yml"))
        .expect("the type parses; its pivot is what is wrong");
    let types = BTreeMap::new();
    let properties = BTreeMap::new();
    let schema = Schema {
        types: &types,
        properties: &properties,
        schedule_properties: &schedule_properties,
        objects: &objects,
        trash: &trash,
    };
    assert_eq!(
        messages(validate_views(&schema, &def)),
        vec![
            "invalid views.rooms.row_property: a pivot needs a select property to pivot on"
                .to_owned()
        ]
    );

    // A tree's parent must be a single relation to its own type.
    let def = parse_type(&read("type_tree_multi_parent.yml"))
        .expect("the type parses; its tree is what is wrong");
    let mut parent = parse_property(&fixture("property_parent.yml")).expect("parent property");
    parent.multi = true;
    let types = BTreeMap::new();
    let properties = BTreeMap::from([("parent".to_owned(), parent)]);
    let schema = Schema {
        types: &types,
        properties: &properties,
        schedule_properties: &schedule_properties,
        objects: &objects,
        trash: &trash,
    };
    assert_eq!(
        messages(validate_views(&schema, &def)),
        vec![
            "invalid views.family.parent_property: parent_property must name a single relation to plant"
                .to_owned()
        ]
    );

    // A layout names only members the type carries.
    let def = parse_type(&read("type_layout_ghost.yml"))
        .expect("the type parses; its layout is what is wrong");
    let types = BTreeMap::new();
    let properties = BTreeMap::new();
    let schema = Schema {
        types: &types,
        properties: &properties,
        schedule_properties: &schedule_properties,
        objects: &objects,
        trash: &trash,
    };
    assert_eq!(
        messages(validate_views(&schema, &def)),
        vec!["invalid layout.fields: names no member: ghost".to_owned()]
    );

    // A saved query sorts only by the cross-type keys.
    let query = parse_query(&read("query_sort_by_property.yml"))
        .expect("the query parses; its sort is what is wrong");
    let def = parse_type(&fixture("type_views.yml")).expect("plant type");
    let types = BTreeMap::from([("plant".to_owned(), def)]);
    let properties = BTreeMap::new();
    let schema = Schema {
        types: &types,
        properties: &properties,
        schedule_properties: &schedule_properties,
        objects: &objects,
        trash: &trash,
    };
    assert_eq!(
        messages(validate_query(&schema, &query)),
        vec!["invalid sorts: must sort by title or updated_at".to_owned()]
    );

    // A membership default is checked against the property it belongs to, so
    // this type is read against a schema that defines its calculated one.
    let def = parse_type(&read("type_default_on_calculated.yml"))
        .expect("the type parses; its default is what is wrong");
    let mut properties = BTreeMap::new();
    properties.insert(
        "total".to_owned(),
        PropertyDef {
            key: "total".to_owned(),
            name: "Total".to_owned(),
            format: PropertyFormat::Number,
            display: None,
            validation: None,
            preview: None,
            options: Vec::new(),
            target_type: None,
            multi: false,
            target_filter: None,
            one_to_one: false,
            compute: Some(ComputeDef {
                kind: ComputeKind::Formula,
                expression: Some("1 + 1".to_owned()),
                relation: None,
                property: None,
                aggregate: None,
                filter: None,
            }),
        },
    );
    let schema = Schema {
        types: &types,
        properties: &properties,
        schedule_properties: &schedule_properties,
        objects: &objects,
        trash: &trash,
    };
    assert_eq!(
        messages(validate_members(&schema, &def).expect_err("a default is refused")),
        vec!["invalid total: a calculated property cannot have a default".to_owned()]
    );
}

/// Validation errors as their display text, in the order they were found.
fn messages(errors: Vec<thing_core::error::CoreError>) -> Vec<String> {
    errors.iter().map(ToString::to_string).collect()
}

#[test]
fn unicode_title_survives_and_still_slugs() {
    let doc = parse_object(&fixture("object_unicode.md")).expect("unicode fixture parses");
    assert_eq!(doc.title, "Étude — 日本語 notes 🪴");
    assert!(
        doc.properties.is_empty(),
        "no properties means no keys at all"
    );
    assert_eq!(doc.body, "");
    // §3's grammar is `[a-z0-9]`, so `É` is a separator and `日本語` collapses to one dash:
    // an accented leading letter is dropped, not transliterated.
    assert_eq!(slugify(&doc.title), "tude-notes");
}

#[test]
fn values_keep_their_formats() {
    use thing_core::model::Value;

    let doc = parse_object(&fixture("object_all_formats.md")).expect("formats fixture parses");
    assert_eq!(doc.properties["alive"], Value::Bool(true));
    assert_eq!(doc.properties["days"], Value::Number(7.0));
    assert_eq!(
        doc.properties["born_on"],
        Value::Text("2026-01-02".to_owned())
    );
    assert_eq!(doc.properties["status"], Value::Text("todo".to_owned()));
    assert_eq!(
        doc.properties["homepage"],
        Value::Text("https://example.com/plant".to_owned())
    );
    assert_eq!(
        doc.properties["related"],
        Value::List(vec![
            "0199f2c1-3333-7c2e-9b1d-2a4f6e8c0a1b".to_owned(),
            "0199f2c1-4444-7c2e-9b1d-2a4f6e8c0a1b".to_owned(),
        ])
    );

    let scheduled =
        parse_object(&fixture("object_scheduled.md")).expect("scheduled fixture parses");
    assert_eq!(
        scheduled.properties["recurrence"],
        Value::Recurrence(thing_core::model::Recurrence {
            kind: thing_core::model::RecurrenceKind::Days,
            every: 3,
            weekday: None,
            day: None,
        })
    );

    let trashed = parse_object(&fixture("object_trashed.md")).expect("trashed fixture parses");
    assert!(trashed.trashed_from.as_deref() == Some("objects/plant/old-fern.md"));
    assert!(trashed.trashed_at.is_some());
    assert!(doc.trashed_at.is_none());
}

#[test]
fn a_schema_four_record_and_space_load_and_rewrite_as_eight() {
    let record = fixture("object_icon.md").replace("schema: 9", "schema: 4");
    let doc = parse_object(&record).expect("a schema 4 record parses");
    assert_eq!(doc.cover, None, "a schema 4 record has no cover");
    let written = serialize_object(&doc);
    assert!(written.starts_with("---\nschema: 9\n"), "{written}");
    assert_eq!(parse_object(&written).expect("upgraded"), doc);

    let space = fixture("space_rooftop.yml").replace("schema: 9", "schema: 4");
    let meta = parse_space(&space).expect("a schema 4 space parses");
    assert!(serialize_space(&meta).starts_with("schema: 9\n"));

    let type_text = fixture("type_views.yml").replace("schema: 9", "schema: 4");
    let def = parse_type(&type_text).expect("a schema 4 type parses");
    assert!(serialize_type(&def).starts_with("schema: 9\n"));

    let property = fixture("property_recurrence.yml").replace("schema: 9", "schema: 4");
    let def = parse_property(&property).expect("a schema 4 property parses");
    assert!(serialize_property(&def).starts_with("schema: 9\n"));
}

#[test]
fn a_schema_five_space_loads_and_rewrites_as_eight() {
    let five = fixture("object_files.md").replace("schema: 9", "schema: 5");
    let doc = parse_object(&five).expect("a schema 5 record parses");
    let written = serialize_object(&doc);
    assert!(written.starts_with("---\nschema: 9\n"), "{written}");
    assert_eq!(parse_object(&written).expect("upgraded"), doc);

    let five = fixture("space_rooftop.yml").replace("schema: 9", "schema: 5");
    let meta = parse_space(&five).expect("a schema 5 space parses");
    assert!(serialize_space(&meta).starts_with("schema: 9\n"));
}

#[test]
fn a_schema_six_space_loads_and_rewrites_as_eight() {
    let six = fixture("object_files.md").replace("schema: 9", "schema: 6");
    let doc = parse_object(&six).expect("a schema 6 record parses");
    let written = serialize_object(&doc);
    assert!(written.starts_with("---\nschema: 9\n"), "{written}");
    assert_eq!(parse_object(&written).expect("upgraded"), doc);

    let six = fixture("space_rooftop.yml").replace("schema: 9", "schema: 6");
    let meta = parse_space(&six).expect("a schema 6 space parses");
    assert!(serialize_space(&meta).starts_with("schema: 9\n"));

    let six = fixture("type_views.yml").replace("schema: 9", "schema: 6");
    let def = parse_type(&six).expect("a schema 6 type parses");
    assert!(serialize_type(&def).starts_with("schema: 9\n"));

    let six = fixture("property_photos.yml").replace("schema: 9", "schema: 6");
    let def = parse_property(&six).expect("a schema 6 property parses");
    assert!(serialize_property(&def).starts_with("schema: 9\n"));
}

/// A `0.8.1` space reads exactly as it did: both new blocks are optional, so a
/// schema-7 file carries no display and no footer, and its next write moves it
/// to schema 8 without inventing either.
#[test]
fn a_schema_seven_type_and_property_load_without_display_or_footer() {
    let property = fixture("property_photos.yml").replace("schema: 9", "schema: 7");
    let def = parse_property(&property).expect("a schema 7 property parses");
    assert_eq!(def.display, None);
    assert!(serialize_property(&def).starts_with("schema: 9\n"));

    let type_text = fixture("type_views.yml")
        .replace("schema: 9", "schema: 7")
        .replace("  footer: false\n", "")
        .replace("  footer_hidden:\n  - room\n", "")
        .replace(
            "  footer_summary:\n    due_date: latest\n    title: rows\n",
            "",
        );
    assert!(!type_text.contains("footer"), "{type_text}");
    let def = parse_type(&type_text).expect("a schema 7 type parses");
    for view in &def.views {
        assert_eq!(view.footer, None, "{}", view.key);
        assert!(view.footer_hidden.is_empty(), "{}", view.key);
        assert!(view.footer_summary.is_empty(), "{}", view.key);
    }
    for member in &def.properties {
        assert_eq!(member.default, None, "{}", member.key);
    }
    assert!(serialize_type(&def).starts_with("schema: 9\n"));
}

#[test]
fn an_object_files_fixture_carries_a_cover_and_attachment_paths() {
    use thing_core::model::Value;
    use thing_core::store::{is_file_path, is_image_path};

    let doc = parse_object(&fixture("object_files.md")).expect("attachments fixture parses");
    let cover = doc.cover.as_deref().expect("the fixture has a cover");
    assert!(is_image_path(std::path::Path::new(cover)), "{cover}");
    for (key, value) in [("photo", "image"), ("care_guide", "file")] {
        let Value::Text(path) = &doc.properties[key] else {
            panic!("{key} is a path");
        };
        assert!(is_file_path(std::path::Path::new(path)), "{key}: {path}");
        if value == "image" {
            assert!(is_image_path(std::path::Path::new(path)), "{key}: {path}");
        }
    }
    let Value::List(photos) = &doc.properties["photos"] else {
        panic!("photos is a list");
    };
    assert_eq!(photos.len(), 2);
    for path in photos {
        assert!(is_file_path(std::path::Path::new(path)), "photos: {path}");
    }
    assert!(
        is_image_path(std::path::Path::new(&photos[1])),
        "the second photo is an image: {}",
        photos[1]
    );
    assert_eq!(
        serialize_object(&doc),
        fixture("object_files.md"),
        "the cover and paths keep their exact spelling"
    );
}
