//! What a valid object, filter and sort are.
//!
//! Validation is structural and schema-aware: a value's variant has to match the
//! property's format, the property has to belong to the type, and a required
//! property has to hold something. A relation whose target no longer exists is
//! deliberately *not* an error — a purged or copied target must not make an
//! unrelated edit impossible — so it is reported through [`dangling_relations`]
//! and the index's `problems()` instead.

use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;

use uuid::Uuid;

use crate::error::CoreError;
use crate::model::{
    CondOp, Condition, Filter, MAX_ATTACHMENTS, MAX_COLUMN_WIDTH, MAX_DECIMALS, MAX_PATTERN_LEN,
    MAX_PINNED, MAX_QUERY_NAME_LEN, MAX_QUERY_TYPES, MAX_RULES, MAX_VIEW_NAME_LEN, MAX_VIEWS,
    MIN_COLUMN_WIDTH, ObjectDoc, ObjectSummary, PropertyDef, PropertyFormat, QueryDef, Sort,
    SummaryKind, TITLE_KEY, TypeDef, UPDATED_AT_KEY, Value, ViewDef, ViewKind, is_reserved_key,
};
use crate::value;

/// Longest object title, in characters.
pub const MAX_TITLE_LEN: usize = 200;

/// The definitions every validation and query runs against.
///
/// Borrowed from the index, so checking a document never copies the schema.
#[derive(Debug, Clone, Copy)]
pub struct Schema<'a> {
    pub types: &'a BTreeMap<String, TypeDef>,
    pub properties: &'a BTreeMap<String, PropertyDef>,
    /// The generated `due_date` / `recurrence` / `last_completed_at`
    /// definitions. Declared properties resolve first, so a hand-edited
    /// conflict stays visible.
    pub schedule_properties: &'a BTreeMap<String, PropertyDef>,
    /// Live objects, so relation targets can be checked.
    pub objects: &'a BTreeMap<Uuid, ObjectDoc>,
    /// Trashed objects still count as existing, so trashing a relation's
    /// target does not make the relation missing.
    pub trash: &'a BTreeMap<Uuid, ObjectDoc>,
}

impl<'a> Schema<'a> {
    /// The type with this key, if the space defines it.
    pub fn type_def(&self, key: &str) -> Option<&'a TypeDef> {
        self.types.get(key)
    }

    /// The property with this key: a declared one first, then a generated
    /// schedule property.
    pub fn property(&self, key: &str) -> Option<&'a PropertyDef> {
        self.properties
            .get(key)
            .or_else(|| self.schedule_properties.get(key))
    }

    /// The object with this id, live or trashed.
    pub fn object(&self, id: Uuid) -> Option<&'a ObjectDoc> {
        self.objects.get(&id).or_else(|| self.trash.get(&id))
    }

    /// Whether any object in the space has this id, live or trashed.
    pub fn knows_object(&self, id: Uuid) -> bool {
        self.object(id).is_some()
    }
}

/// A filter or sort column: the virtual `title`, or a property of the type.
#[derive(Debug, Clone, Copy)]
struct Column<'a> {
    pub key: &'a str,
    pub format: PropertyFormat,
    /// `None` for the title, which is not a property.
    pub property: Option<&'a PropertyDef>,
}

/// Every rule an object must satisfy, all of them collected so a form can show
/// each error at once.
pub fn validate_object(schema: &Schema, doc: &ObjectDoc) -> Result<(), Vec<CoreError>> {
    let Some(def) = schema.type_def(&doc.type_key) else {
        return Err(vec![invalid(
            "type",
            format!("unknown type {}", doc.type_key),
        )]);
    };

    let mut errors = Vec::new();
    if doc.title.trim().is_empty() {
        errors.push(invalid("title", "must not be empty"));
    } else if doc.title.chars().count() > MAX_TITLE_LEN {
        errors.push(invalid(
            "title",
            format!("keep it under {MAX_TITLE_LEN} characters"),
        ));
    }
    if let Some(cover) = &doc.cover
        && !crate::store::is_file_path(Path::new(cover))
    {
        errors.push(invalid("cover", "expected a file path"));
    }
    if let Some(cover_position) = &doc.cover_position {
        if crate::model::parse_cover_position(cover_position).is_none() {
            errors.push(invalid(
                "cover_position",
                "expected two percentages, for example 50% 35%",
            ));
        }
        if doc.cover.is_none() {
            errors.push(invalid("cover_position", "requires a cover"));
        }
    }
    for (key, value) in &doc.properties {
        if is_reserved_key(key) {
            errors.push(invalid(key, "is a reserved frontmatter key"));
            continue;
        }
        let Some(property) = schema.property(key) else {
            errors.push(invalid(key, "unknown property"));
            continue;
        };
        if !def.has_property(key) {
            errors.push(invalid(
                key,
                format!("is not a property of type {}", def.key),
            ));
            continue;
        }
        if property.is_computed() {
            errors.push(invalid(key, "is computed and read-only"));
            continue;
        }
        if let Err(err) = validate_value(schema, property, value) {
            errors.push(err);
        }
    }
    for member in &def.properties {
        if !member.required {
            continue;
        }
        match doc.properties.get(&member.key) {
            Some(value) if !value::is_empty(value) => {}
            _ => errors.push(invalid(&member.key, "is required")),
        }
    }

    if errors.is_empty() {
        Ok(())
    } else {
        Err(errors)
    }
}

/// Checks a type's declared member list: every key is a legal, defined
/// property, listed once, and never one of the generated schedule properties.
///
/// The schedule keys are members implicitly while `schedule` is on; naming one
/// in `properties` would give it a second definition. A computed member is also
/// checked against the whole type, so a formula reference or rollup target that
/// does not resolve is refused where the type is saved. A member's `default` is
/// checked as if it were a stored value.
pub fn validate_members(schema: &Schema, def: &TypeDef) -> Result<(), Vec<CoreError>> {
    let mut errors = Vec::new();
    let mut seen: Vec<&str> = Vec::with_capacity(def.properties.len());
    for member in &def.properties {
        let key = member.key.as_str();
        if !crate::slug::is_valid_key(key) {
            errors.push(invalid(
                key,
                "is not a key: lowercase letters, digits and underscores, starting with a letter",
            ));
        } else if is_reserved_key(key) {
            errors.push(invalid(key, "is a reserved frontmatter key"));
        } else if crate::schedule::is_schedule_key(key) {
            errors.push(invalid(
                key,
                "is generated by scheduling and is not listed in properties",
            ));
        } else if schema.property(key).is_none() {
            errors.push(invalid(key, "is not a property of this space"));
        }
        if member.required && schema.property(key).is_some_and(PropertyDef::is_computed) {
            errors.push(invalid(key, "a calculated property cannot be required"));
        }
        if seen.contains(&key) {
            errors.push(invalid(key, "is listed twice"));
        }
        seen.push(key);
    }
    for member in &def.properties {
        let Some(property) = schema.property(&member.key) else {
            continue;
        };
        if property.is_computed() {
            errors.extend(crate::compute::validate_for_type(schema, def, property));
        }
        if let Some(default) = &member.default
            && let Err(error) = validate_default(schema, property, default)
        {
            errors.push(error);
        }
    }
    if errors.is_empty() {
        Ok(())
    } else {
        Err(errors)
    }
}

/// Checks one membership's `default` as if it were a stored value: the format's
/// variant, the property's options and rules, and a relation's target.
///
/// A calculated property stores nothing to default and a unique one would make
/// the second create a conflict, so neither may carry a default. A relation
/// default names a record that has to exist, because a default is a definition
/// and a definition that names nothing is a mistake — unlike a stored value
/// whose target was purged after it was written.
fn validate_default(
    schema: &Schema,
    property: &PropertyDef,
    value: &Value,
) -> Result<(), CoreError> {
    let key = property.key.as_str();
    if property.is_computed() {
        return Err(invalid(key, "a calculated property cannot have a default"));
    }
    if property
        .validation
        .as_ref()
        .is_some_and(|rules| rules.unique)
    {
        return Err(invalid(key, "a unique property cannot have a default"));
    }
    validate_value(schema, property, value)?;
    if property.format != PropertyFormat::Relation {
        return Ok(());
    }
    for text in value_ids(value) {
        if let Ok(target) = Uuid::parse_str(text)
            && !schema.knows_object(target)
        {
            return Err(invalid(key, "the default record does not exist"));
        }
    }
    Ok(())
}

/// Checks a client-supplied or saved filter against a type.
pub fn validate_filter(
    schema: &Schema,
    def: &TypeDef,
    filter: &Filter,
) -> Result<(), Vec<CoreError>> {
    let errors: Vec<CoreError> = filter
        .conditions
        .iter()
        .filter_map(|condition| validate_condition(schema, def, condition).err())
        .collect();
    if errors.is_empty() {
        Ok(())
    } else {
        Err(errors)
    }
}

/// Checks sort keys against a type.
///
/// `updated_at` is accepted as well: it is the column every type's default view
/// sorts by, and the one the total order breaks ties on.
pub fn validate_sorts(
    schema: &Schema,
    def: &TypeDef,
    sorts: &[Sort],
) -> Result<(), Vec<CoreError>> {
    let errors: Vec<CoreError> = sorts
        .iter()
        .filter_map(|sort| match column(schema, def, &sort.property) {
            Some(_) => None,
            None if sort.property == UPDATED_AT_KEY => None,
            None => Some(not_on_type(def, &sort.property)),
        })
        .collect();
    if errors.is_empty() {
        Ok(())
    } else {
        Err(errors)
    }
}

/// Checks a property's `display` block on its own: which fields a format may
/// carry, the range of `decimals`, and the shape of `currency`.
///
/// A display is presentation, never storage, so every rule here is about a
/// field that would be silently ignored or misread — a currency on a text
/// property, a fifth fraction digit, a symbol where a code belongs.
pub fn validate_display(property: &PropertyDef) -> Vec<CoreError> {
    let Some(display) = &property.display else {
        return Vec::new();
    };
    let mut errors = Vec::new();
    let number = property.format == PropertyFormat::Number;
    for (field, set) in [
        ("currency", display.currency.is_some()),
        ("decimals", display.decimals.is_some()),
        ("grouping", display.grouping.is_some()),
    ] {
        if set && !number {
            errors.push(invalid(
                &format!("display.{field}"),
                "belongs to number properties only",
            ));
        }
    }
    if let Some(currency) = &display.currency
        && !is_currency_code(currency)
    {
        errors.push(invalid(
            "display.currency",
            "must be an ISO 4217 code: three uppercase letters",
        ));
    }
    if let Some(decimals) = display.decimals
        && decimals > MAX_DECIMALS
    {
        errors.push(invalid(
            "display.decimals",
            format!("must be 0 to {MAX_DECIMALS}"),
        ));
    }
    errors
}

/// Whether `code` has the shape of an ISO 4217 code: exactly three uppercase
/// ASCII letters. Whether the code exists is the formatter's question.
fn is_currency_code(code: &str) -> bool {
    code.len() == 3 && code.bytes().all(|byte| byte.is_ascii_uppercase())
}

/// Checks a property's `validation` block on its own: which fields a format
/// may carry, the bounds' variants and order, and the pattern's shape.
///
/// The pattern is compiled here, so a property that saves is one whose values
/// can be checked; a pattern that does not compile is refused with the
/// compiler's own sentence.
pub fn validate_validation(property: &PropertyDef) -> Vec<CoreError> {
    let Some(validation) = &property.validation else {
        return Vec::new();
    };
    if property.is_computed() {
        return vec![invalid(
            "validation",
            "a calculated property cannot be validated",
        )];
    }
    let mut errors = Vec::new();
    let bounded = matches!(
        property.format,
        PropertyFormat::Number | PropertyFormat::Date
    );
    for (field, bound) in [("min", &validation.min), ("max", &validation.max)] {
        let Some(bound) = bound else {
            continue;
        };
        if !bounded {
            errors.push(invalid(
                &format!("validation.{field}"),
                "belongs to number and date properties only",
            ));
        } else if !bound_matches(property.format, bound) {
            errors.push(invalid(
                &format!("validation.{field}"),
                match property.format {
                    PropertyFormat::Date => "expects a YYYY-MM-DD date",
                    _ => "expects a number",
                },
            ));
        }
    }
    if let (Some(min), Some(max)) = (&validation.min, &validation.max)
        && bounded
        && bound_matches(property.format, min)
        && bound_matches(property.format, max)
        && value::compare(property.format, min, max).is_gt()
    {
        errors.push(invalid(
            "validation.min",
            "must not be greater than validation.max",
        ));
    }
    if let Some(pattern) = &validation.pattern {
        if !matches!(
            property.format,
            PropertyFormat::Text | PropertyFormat::Url | PropertyFormat::Email
        ) {
            errors.push(invalid(
                "validation.pattern",
                "belongs to text, url and email properties only",
            ));
        } else if pattern.chars().count() > MAX_PATTERN_LEN {
            errors.push(invalid(
                "validation.pattern",
                format!("keep it under {MAX_PATTERN_LEN} characters"),
            ));
        } else if let Err(message) = compile_pattern(pattern) {
            errors.push(invalid("validation.pattern", message));
        }
    }
    if validation.unique && is_multi_value(property) {
        errors.push(invalid("validation.unique", "needs a single value"));
    }
    errors
}

/// Whether a bound is the variant its format stores: a finite number, or a
/// parseable `YYYY-MM-DD` date.
fn bound_matches(format: PropertyFormat, bound: &Value) -> bool {
    match (format, bound) {
        (PropertyFormat::Number, Value::Number(number)) => number.is_finite(),
        (PropertyFormat::Date, Value::Text(text)) => value::parse_date(text).is_some(),
        _ => false,
    }
}

/// Whether the format stores several values at once, so `unique` has no one
/// thing to compare.
fn is_multi_value(property: &PropertyDef) -> bool {
    match property.format {
        PropertyFormat::MultiSelect
        | PropertyFormat::Attachments
        | PropertyFormat::Recurrence
        | PropertyFormat::List => true,
        PropertyFormat::Relation => property.multi,
        PropertyFormat::Member => property.multi,
        _ => false,
    }
}

/// Compiles a `validation.pattern` as a full match, so `[A-Z]{2}` means exactly
/// two letters rather than a substring.
fn compile_pattern(pattern: &str) -> Result<regex::Regex, String> {
    regex::Regex::new(&format!("^(?:{pattern})$")).map_err(|error| error.to_string())
}

/// Every problem with every view of a type: keys, names, the default, the
/// per-kind fields, and the filter/sorts/columns those views name.
///
/// Field paths are `views.<key>.<field>` (or `default_view` for the one
/// type-level key), so a client can point at the part to fix and the index can
/// name the view a problem belongs to.
pub fn validate_views(schema: &Schema, def: &TypeDef) -> Vec<CoreError> {
    let mut errors = Vec::new();
    if def.views.is_empty() || def.views.len() > MAX_VIEWS {
        errors.push(invalid(
            "views",
            format!("must hold between 1 and {MAX_VIEWS} views"),
        ));
    }
    let mut keys: BTreeSet<&str> = BTreeSet::new();
    let mut names: BTreeSet<String> = BTreeSet::new();
    for view in &def.views {
        if !crate::slug::is_valid_key(&view.key) {
            errors.push(invalid(
                &view_field(view, "key"),
                "must be a lowercase slug starting with a letter",
            ));
        } else if !keys.insert(&view.key) {
            errors.push(invalid(
                &view_field(view, "key"),
                "is used by more than one view",
            ));
        }
        let name = view.name.trim();
        if name.is_empty() || name.chars().count() > MAX_VIEW_NAME_LEN {
            errors.push(invalid(
                &view_field(view, "name"),
                format!("must be 1 to {MAX_VIEW_NAME_LEN} characters"),
            ));
        } else if !names.insert(name.to_lowercase()) {
            errors.push(invalid(
                &view_field(view, "name"),
                "is used by more than one view",
            ));
        }
        validate_view(schema, def, view, &mut errors);
    }
    if !keys.contains(def.default_view.as_str()) {
        errors.push(invalid(
            "default_view",
            format!("names no view: {}", def.default_view),
        ));
    }
    errors.extend(validate_layout(schema, def));
    errors
}

/// Views that structurally depend on `property`: a board's `group_by`, a
/// calendar's or timeline's `date_property`, a pivot's `row_property`, or a
/// tree's `parent_property`.
///
/// Optional references — a table/list/timeline `group_by`, a pivot's
/// `column_property` or `metric`, a timeline's `end_date_property`, a gallery
/// `cover` — are cleared by a removal rather than treated as a reason to refuse
/// one.
pub fn dependent_views<'a>(def: &'a TypeDef, property: &str) -> Vec<&'a ViewDef> {
    def.views
        .iter()
        .filter(|view| {
            let grouped =
                view.kind == ViewKind::Board && view.group_by.as_deref() == Some(property);
            let dated = matches!(view.kind, ViewKind::Calendar | ViewKind::Timeline)
                && view.date_property.as_deref() == Some(property);
            let pivoted =
                view.kind == ViewKind::Pivot && view.row_property.as_deref() == Some(property);
            let branched =
                view.kind == ViewKind::Tree && view.parent_property.as_deref() == Some(property);
            grouped || dated || pivoted || branched
        })
        .collect()
}

/// Checks a type's record layout: every field is a declared member or a
/// generated schedule key, listed once.
pub fn validate_layout(_schema: &Schema, def: &TypeDef) -> Vec<CoreError> {
    let Some(layout) = &def.layout else {
        return Vec::new();
    };
    let mut errors = Vec::new();
    let mut seen: BTreeSet<&str> = BTreeSet::new();
    for key in &layout.fields {
        if !def.has_property(key) {
            errors.push(invalid("layout.fields", format!("names no member: {key}")));
        }
        if !seen.insert(key) {
            errors.push(invalid(
                "layout.fields",
                format!("lists {key} more than once"),
            ));
        }
    }
    errors
}

/// Checks a relation's `preview`: it names a stored, non-computed, non-relation
/// property of the relation's target type.
pub fn validate_preview(schema: &Schema, property: &PropertyDef) -> Vec<CoreError> {
    let Some(preview) = &property.preview else {
        return Vec::new();
    };
    if property.format != PropertyFormat::Relation {
        return vec![invalid("preview", "belongs to relation properties only")];
    }
    let Some(target_type) = &property.target_type else {
        return vec![invalid(
            "preview",
            "preview needs a relation with a target type",
        )];
    };
    let Some(target_def) = schema.type_def(target_type) else {
        return vec![invalid(
            "preview",
            format!("names no property of the target type: {preview}"),
        )];
    };
    if !target_def.has_property(preview) {
        return vec![invalid(
            "preview",
            format!("names no property of the target type: {preview}"),
        )];
    }
    let Some(found) = schema.property(preview) else {
        return vec![invalid(
            "preview",
            format!("names no property of the target type: {preview}"),
        )];
    };
    if found.is_computed() {
        return vec![invalid("preview", "must name a stored property")];
    }
    if found.format == PropertyFormat::Relation {
        return vec![invalid("preview", "must not name a relation")];
    }
    Vec::new()
}

/// Checks a saved cross-type query: a key, a name, one to twenty existing
/// types, a filter every type can satisfy, and only cross-type sort keys.
pub fn validate_query(schema: &Schema, query: &QueryDef) -> Vec<CoreError> {
    let mut errors = Vec::new();
    if !crate::slug::is_valid_key(&query.key) {
        errors.push(invalid(
            "key",
            "must be a lowercase slug starting with a letter",
        ));
    }
    let name = query.name.trim();
    if name.is_empty() || name.chars().count() > MAX_QUERY_NAME_LEN {
        errors.push(invalid(
            "name",
            format!("must be 1 to {MAX_QUERY_NAME_LEN} characters"),
        ));
    }
    if query.types.is_empty() || query.types.len() > MAX_QUERY_TYPES {
        errors.push(invalid(
            "types",
            format!("must hold between 1 and {MAX_QUERY_TYPES} types"),
        ));
    }
    let mut seen: BTreeSet<&str> = BTreeSet::new();
    for key in &query.types {
        if !seen.insert(key) {
            errors.push(invalid("types", format!("lists {key} more than once")));
        }
        if schema.type_def(key).is_none() {
            errors.push(invalid("types", format!("names no type: {key}")));
        }
    }
    let mut filter_errors: Vec<CoreError> = Vec::new();
    for key in &query.types {
        let Some(def) = schema.type_def(key) else {
            continue;
        };
        let Err(found) = validate_filter(schema, def, &query.filter) else {
            continue;
        };
        for error in found {
            let error = rebase(error, "filter");
            if !filter_errors
                .iter()
                .any(|existing| existing.to_string() == error.to_string())
            {
                filter_errors.push(error);
            }
        }
    }
    errors.extend(filter_errors);
    if query
        .sorts
        .iter()
        .any(|sort| sort.property != TITLE_KEY && sort.property != UPDATED_AT_KEY)
    {
        errors.push(invalid("sorts", "must sort by title or updated_at"));
    }
    errors
}

fn validate_view(schema: &Schema, def: &TypeDef, view: &ViewDef, errors: &mut Vec<CoreError>) {
    match view.kind {
        ViewKind::Calendar => {
            if !view.columns.is_empty() {
                errors.push(invalid(
                    &view_field(view, "columns"),
                    "must be empty for a calendar",
                ));
            }
        }
        ViewKind::Pivot => {
            if !view.columns.is_empty() {
                errors.push(invalid(
                    &view_field(view, "columns"),
                    "must be empty for a pivot",
                ));
            }
        }
        ViewKind::Timeline => {
            if !view.columns.is_empty() {
                errors.push(invalid(
                    &view_field(view, "columns"),
                    "must be empty for a timeline",
                ));
            }
        }
        ViewKind::Table | ViewKind::Board | ViewKind::Gallery | ViewKind::List | ViewKind::Tree => {
            if view.columns.first().map(String::as_str) != Some(TITLE_KEY) {
                errors.push(invalid(
                    &view_field(view, "columns"),
                    "must start with title",
                ));
            }
        }
    }
    let mut seen: BTreeSet<&str> = BTreeSet::new();
    for key in &view.columns {
        if !seen.insert(key) {
            errors.push(invalid(
                &view_field(view, "columns"),
                format!("lists {key} more than once"),
            ));
        }
        if column(schema, def, key).is_none() {
            errors.push(invalid(
                &view_field(view, "columns"),
                format!("names no member: {key}"),
            ));
        }
    }

    if view.kind != ViewKind::Table && !view.widths.is_empty() {
        errors.push(invalid(
            &view_field(view, "widths"),
            "belongs to table views only",
        ));
    }
    for (key, width) in &view.widths {
        if !view.columns.iter().any(|column| column == key) {
            errors.push(invalid(
                &view_field(view, &format!("widths.{key}")),
                "is not a column of this view",
            ));
        }
        if !(MIN_COLUMN_WIDTH..=MAX_COLUMN_WIDTH).contains(width) {
            errors.push(invalid(
                &view_field(view, &format!("widths.{key}")),
                format!("must be {MIN_COLUMN_WIDTH} to {MAX_COLUMN_WIDTH} pixels"),
            ));
        }
    }

    // The summary band is a table's, and its denylist names columns of that
    // table. `footer: false` is kept alongside a denylist rather than clearing
    // it: the two switches are edited apart, so turning the band back on
    // restores what the reader hid.
    if view.kind == ViewKind::Table {
        let mut hidden: BTreeSet<&str> = BTreeSet::new();
        for key in &view.footer_hidden {
            if !hidden.insert(key) {
                errors.push(invalid(
                    &view_field(view, &format!("footer_hidden.{key}")),
                    "is listed twice",
                ));
            }
            if !view.columns.iter().any(|column| column == key) {
                errors.push(invalid(
                    &view_field(view, &format!("footer_hidden.{key}")),
                    "is not a column of this view",
                ));
            }
        }
        for (key, kind) in &view.footer_summary {
            let field = view_field(view, &format!("footer_summary.{key}"));
            if !view.columns.iter().any(|column| column == key) {
                errors.push(invalid(&field, "is not a column of this view"));
                continue;
            }
            let fits = if key == TITLE_KEY {
                *kind == SummaryKind::Rows
            } else {
                column(schema, def, key).is_some_and(|found| kind.fits(found.format))
            };
            if !fits {
                errors.push(invalid(&field, "does not fit this column's format"));
            }
        }
    } else {
        if view.footer.is_some() {
            errors.push(invalid(
                &view_field(view, "footer"),
                "belongs to table views only",
            ));
        }
        if !view.footer_hidden.is_empty() {
            errors.push(invalid(
                &view_field(view, "footer_hidden"),
                "belongs to table views only",
            ));
        }
        if !view.footer_summary.is_empty() {
            errors.push(invalid(
                &view_field(view, "footer_summary"),
                "belongs to table views only",
            ));
        }
    }

    match (&view.group_by, view.kind) {
        (Some(key), ViewKind::Board | ViewKind::Table | ViewKind::List | ViewKind::Timeline) => {
            match column(schema, def, key) {
                Some(found) if found.format == PropertyFormat::Select => {}
                Some(_) => errors.push(invalid(
                    &view_field(view, "group_by"),
                    "must name a select property",
                )),
                None => errors.push(invalid(
                    &view_field(view, "group_by"),
                    format!("names no member: {key}"),
                )),
            }
        }
        (Some(_), _) => errors.push(invalid(
            &view_field(view, "group_by"),
            "belongs to board, table, list and timeline views only",
        )),
        (None, ViewKind::Board) => errors.push(invalid(
            &view_field(view, "group_by"),
            "is required for a board",
        )),
        (None, _) => {}
    }

    match (&view.cover, view.kind) {
        (Some(key), ViewKind::Gallery) => match column(schema, def, key) {
            Some(found) if found.property.is_some() => {}
            Some(_) => errors.push(invalid(
                &view_field(view, "cover"),
                "must name a property, not title",
            )),
            None => errors.push(invalid(
                &view_field(view, "cover"),
                format!("names no member: {key}"),
            )),
        },
        (Some(_), _) => errors.push(invalid(
            &view_field(view, "cover"),
            "belongs to gallery views only",
        )),
        (None, _) => {}
    }

    match (&view.date_property, view.kind) {
        (Some(key), ViewKind::Calendar | ViewKind::Timeline) => match column(schema, def, key) {
            Some(found) if found.format == PropertyFormat::Date => {}
            Some(found) if found.format == PropertyFormat::Datetime => errors.push(invalid(
                &view_field(view, "date_property"),
                "must name a date property, not a datetime",
            )),
            Some(_) => errors.push(invalid(
                &view_field(view, "date_property"),
                "must name a date property",
            )),
            None => errors.push(invalid(
                &view_field(view, "date_property"),
                format!("names no member: {key}"),
            )),
        },
        (Some(_), _) => errors.push(invalid(
            &view_field(view, "date_property"),
            "belongs to calendar views only",
        )),
        (None, ViewKind::Calendar) => errors.push(invalid(
            &view_field(view, "date_property"),
            "is required for a calendar",
        )),
        (None, ViewKind::Timeline) => errors.push(invalid(
            &view_field(view, "date_property"),
            "is required for a timeline",
        )),
        (None, _) => {}
    }

    if let Some(key) = &view.end_date_property {
        if view.kind != ViewKind::Timeline {
            errors.push(invalid(
                &view_field(view, "end_date_property"),
                "belongs to timeline views only",
            ));
        } else {
            match column(schema, def, key) {
                Some(found) if found.format == PropertyFormat::Date => {}
                Some(found) if found.format == PropertyFormat::Datetime => errors.push(invalid(
                    &view_field(view, "end_date_property"),
                    "must name a date property, not a datetime",
                )),
                Some(_) => errors.push(invalid(
                    &view_field(view, "end_date_property"),
                    "must name a date property",
                )),
                None => errors.push(invalid(
                    &view_field(view, "end_date_property"),
                    format!("names no member: {key}"),
                )),
            }
        }
    }

    match (&view.row_property, view.kind) {
        (Some(key), ViewKind::Pivot) => match column(schema, def, key) {
            Some(found) if found.format == PropertyFormat::Select => {}
            Some(_) => errors.push(invalid(
                &view_field(view, "row_property"),
                "a pivot needs a select property to pivot on",
            )),
            None => errors.push(invalid(
                &view_field(view, "row_property"),
                format!("names no member: {key}"),
            )),
        },
        (None, ViewKind::Pivot) => errors.push(invalid(
            &view_field(view, "row_property"),
            "a pivot needs a select property to pivot on",
        )),
        (Some(_), _) => errors.push(invalid(
            &view_field(view, "row_property"),
            "belongs to pivot views only",
        )),
        (None, _) => {}
    }

    match (&view.column_property, view.kind) {
        (Some(key), ViewKind::Pivot) => match column(schema, def, key) {
            Some(found) if found.format == PropertyFormat::Select => {}
            Some(_) => errors.push(invalid(
                &view_field(view, "column_property"),
                "must name a select property",
            )),
            None => errors.push(invalid(
                &view_field(view, "column_property"),
                format!("names no member: {key}"),
            )),
        },
        (Some(_), _) => errors.push(invalid(
            &view_field(view, "column_property"),
            "belongs to pivot views only",
        )),
        (None, _) => {}
    }

    if let Some(metric) = &view.metric {
        if view.kind != ViewKind::Pivot {
            errors.push(invalid(
                &view_field(view, "metric"),
                "belongs to pivot views only",
            ));
        } else if metric.property == TITLE_KEY {
            if metric.kind != SummaryKind::Rows {
                errors.push(invalid(
                    &view_field(view, "metric"),
                    "title accepts only the rows measure",
                ));
            }
        } else {
            match column(schema, def, &metric.property) {
                Some(found) if metric.kind.fits(found.format) => {}
                Some(_) => errors.push(invalid(
                    &view_field(view, "metric"),
                    "does not fit this property's format",
                )),
                None => errors.push(invalid(
                    &view_field(view, "metric.property"),
                    format!("names no member: {}", metric.property),
                )),
            }
        }
    }

    match (&view.parent_property, view.kind) {
        (Some(key), ViewKind::Tree) => match column(schema, def, key) {
            Some(found)
                if found.property.is_some_and(|property| {
                    property.format == PropertyFormat::Relation
                        && !property.multi
                        && property.target_type.as_deref() == Some(def.key.as_str())
                }) => {}
            Some(_) => errors.push(invalid(
                &view_field(view, "parent_property"),
                format!("parent_property must name a single relation to {}", def.key),
            )),
            None => errors.push(invalid(
                &view_field(view, "parent_property"),
                format!("names no member: {key}"),
            )),
        },
        (None, ViewKind::Tree) => errors.push(invalid(
            &view_field(view, "parent_property"),
            format!("parent_property must name a single relation to {}", def.key),
        )),
        (Some(_), _) => errors.push(invalid(
            &view_field(view, "parent_property"),
            "belongs to tree views only",
        )),
        (None, _) => {}
    }

    let rules_legal = matches!(
        view.kind,
        ViewKind::Table | ViewKind::Board | ViewKind::Gallery | ViewKind::List | ViewKind::Tree
    );
    if !rules_legal {
        if !view.rules.is_empty() {
            errors.push(invalid(
                &view_field(view, "rules"),
                "belongs to table, board, gallery, list and tree views only",
            ));
        }
    } else {
        if view.rules.len() > MAX_RULES {
            errors.push(invalid(
                &view_field(view, "rules"),
                format!("must hold at most {MAX_RULES} rules"),
            ));
        }
        for (index, rule) in view.rules.iter().enumerate() {
            if let Err(found) = validate_filter(schema, def, &rule.when) {
                let at = view_field(view, &format!("rules.{index}.when"));
                errors.extend(found.into_iter().map(|error| rebase(error, &at)));
            }
        }
    }

    if view.row_height.is_some() && !matches!(view.kind, ViewKind::Table | ViewKind::List) {
        errors.push(invalid(
            &view_field(view, "row_height"),
            "belongs to table and list views only",
        ));
    }

    if let Some(pinned) = view.pinned {
        if view.kind != ViewKind::Table {
            errors.push(invalid(
                &view_field(view, "pinned"),
                "belongs to table views only",
            ));
        } else if pinned > MAX_PINNED {
            errors.push(invalid(
                &view_field(view, "pinned"),
                format!("must be 0 to {MAX_PINNED}"),
            ));
        }
    }

    if let Err(found) = validate_filter(schema, def, &view.filter) {
        let at = view_field(view, "filter");
        errors.extend(found.into_iter().map(|error| rebase(error, &at)));
    }
    if let Err(found) = validate_sorts(schema, def, &view.sorts) {
        let at = view_field(view, "sorts");
        errors.extend(found.into_iter().map(|error| rebase(error, &at)));
    }
}

fn view_field(view: &ViewDef, field: &str) -> String {
    format!("views.{}.{field}", view.key)
}

/// Rewrites a filter or sort error's field under the path that carries it.
fn rebase(error: CoreError, at: &str) -> CoreError {
    match error {
        CoreError::ValidationFailed { field, message } => {
            invalid(&format!("{at}.{field}"), message)
        }
        other => other,
    }
}

/// Every relation value whose target is not in the space, as `(property, target)`.
pub fn dangling_relations<'a>(schema: &Schema, doc: &'a ObjectDoc) -> Vec<(&'a str, Uuid)> {
    let mut dangling = Vec::new();
    for (key, value) in &doc.properties {
        if schema.property(key).map(|def| def.format) != Some(PropertyFormat::Relation) {
            continue;
        }
        for text in value_ids(value) {
            match Uuid::parse_str(text) {
                Ok(target) if !schema.knows_object(target) => dangling.push((key.as_str(), target)),
                _ => {}
            }
        }
    }
    dangling
}

/// The distinct ids of relation targets that are not in the space, sorted.
pub fn missing_relations(schema: &Schema, doc: &ObjectDoc) -> Vec<Uuid> {
    let mut missing: Vec<Uuid> = dangling_relations(schema, doc)
        .into_iter()
        .map(|(_, target)| target)
        .collect();
    missing.sort_unstable();
    missing.dedup();
    missing
}

/// Which cross-record rule a write would break.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ConflictKind {
    /// A `unique` value another live record already holds.
    Duplicate,
    /// A `one_to_one` target another live record already links.
    TargetTaken,
}

/// One live record that already holds what a write wants to store.
#[derive(Debug, Clone, PartialEq)]
pub struct Conflict {
    pub property: String,
    /// The value already held: the record's own value, or a taken target's id.
    pub value: Value,
    /// The held value as a reader sees it; a taken target reads as its title.
    pub value_label: String,
    pub kind: ConflictKind,
    pub holder: Uuid,
    pub holder_title: String,
}

impl Conflict {
    /// The sentence a refused write carries.
    pub fn message(&self) -> String {
        match self.kind {
            ConflictKind::Duplicate => format!(
                "{} must be unique; {} is already on \"{}\"",
                self.property, self.value_label, self.holder_title
            ),
            ConflictKind::TargetTaken => format!(
                "{}: {} is already linked by \"{}\"",
                self.property, self.value_label, self.holder_title
            ),
        }
    }
}

/// Every cross-record rule the document would break.
///
/// Structural rules live in [`validate_object`]; this is the state one file
/// cannot answer. Only live records count and the document itself is excluded,
/// so trash never blocks a write and a save never collides with its own
/// previous value. A `unique` value is compared within the document's type; a
/// `one_to_one` target is taken by any live record that links it.
pub fn conflicts(schema: &Schema, doc: &ObjectDoc) -> Vec<Conflict> {
    let mut found = Vec::new();
    for (key, value) in &doc.properties {
        let Some(property) = schema.property(key) else {
            continue;
        };
        if !property
            .validation
            .as_ref()
            .is_some_and(|validation| validation.unique)
        {
            continue;
        }
        for other in schema.objects.values() {
            if other.id == doc.id || other.type_key != doc.type_key {
                continue;
            }
            let Some(held) = other.properties.get(key) else {
                continue;
            };
            if value::equals(property.format, held, value) {
                found.push(Conflict {
                    property: key.clone(),
                    value: value.clone(),
                    value_label: value::plain(value),
                    kind: ConflictKind::Duplicate,
                    holder: other.id,
                    holder_title: other.title.clone(),
                });
            }
        }
    }
    for (key, value) in &doc.properties {
        let Some(property) = schema.property(key) else {
            continue;
        };
        if !property.one_to_one || property.format != PropertyFormat::Relation {
            continue;
        }
        for text in value_ids(value) {
            for other in schema.objects.values() {
                if other.id == doc.id {
                    continue;
                }
                let Some(held) = other.properties.get(key) else {
                    continue;
                };
                if !value_ids(held).any(|id| id == text) {
                    continue;
                }
                let value_label = Uuid::parse_str(text)
                    .ok()
                    .and_then(|id| schema.object(id))
                    .map(|object| object.title.clone())
                    .unwrap_or_else(|| text.to_owned());
                found.push(Conflict {
                    property: key.clone(),
                    value: Value::Text(text.to_owned()),
                    value_label,
                    kind: ConflictKind::TargetTaken,
                    holder: other.id,
                    holder_title: other.title.clone(),
                });
            }
        }
    }
    found
}

fn validate_value(schema: &Schema, property: &PropertyDef, value: &Value) -> Result<(), CoreError> {
    let key = property.key.as_str();
    if !variant_matches(property, value) {
        return Err(invalid(
            key,
            format!(
                "expected {}, found {}",
                value::expected(property.format),
                value_kind(value)
            ),
        ));
    }
    let checked = match (property.format, value) {
        (PropertyFormat::Date, Value::Text(text)) if value::parse_date(text).is_none() => {
            Err(invalid(key, "expected a YYYY-MM-DD date"))
        }
        (PropertyFormat::Datetime, Value::Text(text)) if value::parse_datetime(text).is_none() => {
            Err(invalid(key, "expected an RFC 3339 datetime"))
        }
        (PropertyFormat::Url, Value::Text(text)) if !looks_like_url(text) => {
            Err(invalid(key, "expected a URL"))
        }
        (PropertyFormat::Email, Value::Text(text)) if !looks_like_email(text) => {
            Err(invalid(key, "expected an email address"))
        }
        (PropertyFormat::File, Value::Text(path))
            if !crate::store::is_file_path(Path::new(path)) =>
        {
            Err(invalid(key, "expected a file path"))
        }
        (PropertyFormat::Image, Value::Text(path))
            if !crate::store::is_image_path(Path::new(path)) =>
        {
            Err(invalid(key, "expected an image path"))
        }
        (PropertyFormat::Attachments, Value::List(paths)) => validate_attachments(key, paths),
        (PropertyFormat::Select, Value::Text(option)) => {
            check_options(property, std::iter::once(option.as_str()))
        }
        (PropertyFormat::MultiSelect, Value::List(options)) => {
            check_options(property, options.iter().map(String::as_str))
        }
        (PropertyFormat::Relation, _) => validate_relation(schema, property, value),
        (PropertyFormat::Member, _) => validate_member(key, value),
        (PropertyFormat::Recurrence, Value::Recurrence(recurrence)) => {
            crate::schedule::validate_recurrence(recurrence)
        }
        _ => Ok(()),
    };
    checked?;
    check_validation(property, value)
}

/// Applies a property's `validation` block to a value its format already
/// accepted: the bounds, then the pattern.
fn check_validation(property: &PropertyDef, value: &Value) -> Result<(), CoreError> {
    let Some(validation) = &property.validation else {
        return Ok(());
    };
    let key = property.key.as_str();
    let bounded = matches!(
        property.format,
        PropertyFormat::Number | PropertyFormat::Date
    );
    if bounded {
        if let Some(min) = &validation.min
            && bound_matches(property.format, min)
            && value::compare(property.format, value, min).is_lt()
        {
            return Err(invalid(
                key,
                format!("must be at least {}", value::plain(min)),
            ));
        }
        if let Some(max) = &validation.max
            && bound_matches(property.format, max)
            && value::compare(property.format, value, max).is_gt()
        {
            return Err(invalid(
                key,
                format!("must be at most {}", value::plain(max)),
            ));
        }
    }
    let patterned = matches!(
        property.format,
        PropertyFormat::Text | PropertyFormat::Url | PropertyFormat::Email
    );
    if patterned
        && let Some(pattern) = &validation.pattern
        && let Value::Text(text) = value
        && let Ok(regex) = compile_pattern(pattern)
        && !regex.is_match(text)
    {
        return Err(invalid(key, format!("must match {pattern}")));
    }
    Ok(())
}

fn validate_condition(
    schema: &Schema,
    def: &TypeDef,
    condition: &Condition,
) -> Result<(), CoreError> {
    let Some(column) = column(schema, def, &condition.property) else {
        return Err(not_on_type(def, &condition.property));
    };
    let key = column.key;
    if column.format == PropertyFormat::Attachments
        && !matches!(condition.condition, CondOp::IsEmpty | CondOp::IsNotEmpty)
    {
        return Err(invalid(key, "supports only is_empty and is_not_empty"));
    }
    if column.format == PropertyFormat::List {
        if !matches!(
            condition.condition,
            CondOp::Contains | CondOp::NotContains | CondOp::IsEmpty | CondOp::IsNotEmpty
        ) {
            return Err(invalid(
                key,
                "supports only contains, not_contains, is_empty and is_not_empty",
            ));
        }
        if matches!(condition.condition, CondOp::Contains | CondOp::NotContains)
            && !matches!(condition.value, Some(Value::Text(_)))
        {
            return Err(invalid(key, "expects a single text value"));
        }
    }
    match condition.condition {
        CondOp::IsEmpty | CondOp::IsNotEmpty => match condition.value {
            None => Ok(()),
            Some(_) => Err(invalid(key, "takes no value")),
        },
        CondOp::In | CondOp::NotIn | CondOp::AllIn => match &condition.value {
            Some(Value::List(_)) => check_condition_options(column, condition.value.as_ref()),
            _ => Err(invalid(key, "expects a list of values")),
        },
        _ => match &condition.value {
            Some(value) => {
                if !value_is_scalar(value, takes_lists(column)) {
                    return Err(invalid(
                        key,
                        format!(
                            "expects a single {}, found {}",
                            value::expected(column.format),
                            value_kind(value)
                        ),
                    ));
                }
                check_condition_options(column, condition.value.as_ref())
            }
            None => Err(invalid(key, "expects a value")),
        },
    }
}

/// Whether a filter value for this column may be a list: a multi-value column
/// takes one, a single-value column does not.
fn takes_lists(column: Column<'_>) -> bool {
    match column.property {
        Some(property) => match property.format {
            PropertyFormat::MultiSelect => true,
            PropertyFormat::Relation => property.multi,
            PropertyFormat::Member => property.multi,
            _ => false,
        },
        None => false,
    }
}

fn check_condition_options(column: Column<'_>, value: Option<&Value>) -> Result<(), CoreError> {
    let Some(property) = column.property else {
        return Ok(());
    };
    if !matches!(
        property.format,
        PropertyFormat::Select | PropertyFormat::MultiSelect
    ) {
        return Ok(());
    }
    match value {
        Some(Value::Text(option)) => check_options(property, std::iter::once(option.as_str())),
        Some(Value::List(options)) => check_options(property, options.iter().map(String::as_str)),
        _ => Ok(()),
    }
}

/// The column a filter or sort names, if the type has it.
fn column<'a>(schema: &Schema<'a>, def: &'a TypeDef, key: &'a str) -> Option<Column<'a>> {
    if key == TITLE_KEY {
        return Some(Column {
            key,
            format: PropertyFormat::Text,
            property: None,
        });
    }
    if !def.has_property(key) {
        return None;
    }
    let property = schema.property(key)?;
    Some(Column {
        key,
        format: property.format,
        property: Some(property),
    })
}

fn not_on_type(def: &TypeDef, key: &str) -> CoreError {
    invalid(key, format!("is not a property of type {}", def.key))
}

fn variant_matches(property: &PropertyDef, value: &Value) -> bool {
    match property.format {
        PropertyFormat::Text
        | PropertyFormat::Select
        | PropertyFormat::Url
        | PropertyFormat::Email
        | PropertyFormat::Date
        | PropertyFormat::Datetime
        | PropertyFormat::File
        | PropertyFormat::Image => matches!(value, Value::Text(_)),
        PropertyFormat::Number => matches!(value, Value::Number(_)),
        PropertyFormat::Checkbox => matches!(value, Value::Bool(_)),
        PropertyFormat::MultiSelect | PropertyFormat::Attachments | PropertyFormat::List => {
            matches!(value, Value::List(_))
        }
        PropertyFormat::Relation if property.multi => matches!(value, Value::List(_)),
        PropertyFormat::Relation => matches!(value, Value::Text(_)),
        PropertyFormat::Member if property.multi => matches!(value, Value::List(_)),
        PropertyFormat::Member => matches!(value, Value::Text(_)),
        PropertyFormat::Recurrence => matches!(value, Value::Recurrence(_)),
    }
}

/// Every path must be canonical, the list must fit the cap, and no file may
/// appear twice: a set-backed grid has no meaning for a repeated path.
fn validate_attachments(key: &str, paths: &[String]) -> Result<(), CoreError> {
    if paths.len() > MAX_ATTACHMENTS {
        return Err(invalid(
            key,
            format!("holds at most {MAX_ATTACHMENTS} files"),
        ));
    }
    if paths
        .iter()
        .any(|path| !crate::store::is_file_path(Path::new(path)))
    {
        return Err(invalid(key, "expected a list of file paths"));
    }
    let mut seen = BTreeSet::new();
    if paths.iter().any(|path| !seen.insert(path.as_str())) {
        return Err(invalid(key, "lists the same file twice"));
    }
    Ok(())
}

fn value_is_scalar(value: &Value, list_allowed: bool) -> bool {
    match value {
        Value::List(_) => list_allowed,
        Value::Text(_) | Value::Number(_) | Value::Bool(_) | Value::Recurrence(_) => true,
    }
}

fn check_options<'a>(
    property: &PropertyDef,
    values: impl Iterator<Item = &'a str>,
) -> Result<(), CoreError> {
    for value in values {
        if !property.options.iter().any(|option| option.key == value) {
            return Err(invalid(&property.key, format!("unknown option {value}")));
        }
    }
    Ok(())
}

fn validate_relation(
    schema: &Schema,
    property: &PropertyDef,
    value: &Value,
) -> Result<(), CoreError> {
    for text in value_ids(value) {
        let Ok(target) = Uuid::parse_str(text) else {
            return Err(invalid(
                &property.key,
                format!("{text:?} is not an object id"),
            ));
        };
        let Some(object) = schema.object(target) else {
            continue;
        };
        if let Some(wanted) = &property.target_type
            && object.type_key != *wanted
        {
            return Err(invalid(
                &property.key,
                format!("the linked record is a {}, not a {wanted}", object.type_key),
            ));
        }
        // The picker narrows to the same filter, but CSV and an API client do
        // not go through it, so the write is where it holds.
        if let Some(filter) = &property.target_filter
            && !crate::filter::row_matches(filter, &ObjectSummary::from(object), schema)
        {
            return Err(invalid(
                &property.key,
                format!(
                    "linked record \"{}\" does not match this relation's filter",
                    object.title
                ),
            ));
        }
    }
    Ok(())
}

/// A member value is one account id, or several when `multi`. Membership is
/// deliberately not checked here: a member removed from the space keeps their
/// id and is reported by the space health read, never blocks an edit.
fn validate_member(key: &str, value: &Value) -> Result<(), CoreError> {
    for text in value_ids(value) {
        if Uuid::parse_str(text).is_err() {
            return Err(invalid(key, format!("{text:?} is not an account id")));
        }
    }
    Ok(())
}

/// The strings a relation or member value holds, single or multi.
fn value_ids(value: &Value) -> impl Iterator<Item = &str> {
    let texts: &[String] = match value {
        Value::Text(text) => std::slice::from_ref(text),
        Value::List(items) => items,
        Value::Number(_) | Value::Bool(_) | Value::Recurrence(_) => &[],
    };
    texts.iter().map(String::as_str)
}

/// Deliberately shallow: a scheme and no whitespace.
fn looks_like_url(text: &str) -> bool {
    let Some((scheme, rest)) = text.split_once("://") else {
        return false;
    };
    !scheme.is_empty()
        && !rest.is_empty()
        && scheme
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '+' | '-' | '.'))
        && !text.chars().any(char::is_whitespace)
}

/// Deliberately shallow: one `@`, both halves non-empty, a dot in the domain.
fn looks_like_email(text: &str) -> bool {
    let mut parts = text.split('@');
    let (Some(local), Some(domain), None) = (parts.next(), parts.next(), parts.next()) else {
        return false;
    };
    !local.is_empty()
        && domain.contains('.')
        && !domain.starts_with('.')
        && !domain.ends_with('.')
        && !text.chars().any(char::is_whitespace)
}

fn value_kind(value: &Value) -> &'static str {
    match value {
        Value::Text(_) => "text",
        Value::Number(_) => "a number",
        Value::Bool(_) => "a boolean",
        Value::List(_) => "a list",
        Value::Recurrence(_) => "a recurrence",
    }
}

fn invalid(field: &str, message: impl Into<String>) -> CoreError {
    CoreError::ValidationFailed {
        field: field.to_owned(),
        message: message.into(),
    }
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;
    static SCHEDULE_PROPERTIES: std::sync::LazyLock<BTreeMap<String, PropertyDef>> =
        std::sync::LazyLock::new(crate::schedule::schedule_property_defs);

    use time::OffsetDateTime;

    use super::*;
    use crate::model::{
        Aggregate, Align, ComputeDef, ComputeKind, Direction, DisplayDef, EmptyPlacement, FilterOp,
        Metric, OptionDef, RecordLayout, Recurrence, RecurrenceKind, RowHeight, Rule, SummaryKind,
        Tone, TypeProperty, ValidationDef, Value, ViewDef, ViewKind,
    };

    fn at() -> OffsetDateTime {
        OffsetDateTime::from_unix_timestamp(1_760_000_000).expect("valid timestamp")
    }

    fn me() -> Uuid {
        Uuid::from_u128(1)
    }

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

    fn option(key: &str) -> OptionDef {
        OptionDef {
            key: key.to_owned(),
            name: key.to_owned(),
            color: "grey".to_owned(),
        }
    }

    /// A type whose properties cover every format, a second type to point a
    /// mismatched relation at, and one object of each.
    struct Fixture {
        types: BTreeMap<String, TypeDef>,
        properties: BTreeMap<String, PropertyDef>,
        objects: BTreeMap<Uuid, ObjectDoc>,
        trash: BTreeMap<Uuid, ObjectDoc>,
    }

    impl Fixture {
        fn new() -> Self {
            let mut select = property("status", PropertyFormat::Select);
            select.options = vec![option("todo"), option("done")];
            let mut tags = property("tags", PropertyFormat::MultiSelect);
            tags.options = vec![option("a"), option("b")];
            let mut related = property("related", PropertyFormat::Relation);
            related.target_type = Some("plant".to_owned());
            let mut many = property("many", PropertyFormat::Relation);
            many.target_type = Some("plant".to_owned());
            many.multi = true;

            let properties: BTreeMap<String, PropertyDef> = [
                property("room", PropertyFormat::Text),
                property("count", PropertyFormat::Number),
                property("done", PropertyFormat::Checkbox),
                property("watered", PropertyFormat::Date),
                property("seen", PropertyFormat::Datetime),
                property("link", PropertyFormat::Url),
                property("mail", PropertyFormat::Email),
                property("off_type", PropertyFormat::Text),
                select,
                tags,
                related,
                many,
                property("repeat", PropertyFormat::Recurrence),
                property("photos", PropertyFormat::Attachments),
            ]
            .into_iter()
            .map(|def| (def.key.clone(), def))
            .collect();

            let listed = [
                "room", "count", "done", "watered", "seen", "link", "mail", "status", "tags",
                "related", "many", "repeat", "photos",
            ];
            let def = TypeDef {
                key: "plant".to_owned(),
                name: "Plant".to_owned(),
                name_plural: "Plants".to_owned(),
                icon: None,
                description: String::new(),
                schedule: false,
                schedule_labels: Default::default(),
                properties: listed
                    .into_iter()
                    .map(|key| TypeProperty {
                        key: key.to_owned(),
                        required: key == "room",
                        featured: false,
                        default: None,
                    })
                    .collect(),
                views: vec![ViewDef {
                    key: "all".to_owned(),
                    name: "All".to_owned(),
                    kind: ViewKind::Table,
                    sorts: Vec::new(),
                    filter: Filter {
                        op: FilterOp::And,
                        conditions: Vec::new(),
                    },
                    columns: vec![TITLE_KEY.to_owned()],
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
                }],
                default_view: "all".to_owned(),
                layout: None,
            };
            let mut tree = def.clone();
            tree.key = "tree".to_owned();
            tree.properties.clear();

            let types = [(def.key.clone(), def), (tree.key.clone(), tree)]
                .into_iter()
                .collect();

            let objects = [
                (doc(2, "plant", "Monstera"), Uuid::from_u128(2)),
                (doc(3, "tree", "Oak"), Uuid::from_u128(3)),
            ]
            .into_iter()
            .map(|(doc, id)| (id, doc))
            .collect();
            Self {
                types,
                properties,
                objects,
                trash: BTreeMap::new(),
            }
        }

        fn schema(&self) -> Schema<'_> {
            Schema {
                types: &self.types,
                properties: &self.properties,
                schedule_properties: &SCHEDULE_PROPERTIES,
                objects: &self.objects,
                trash: &self.trash,
            }
        }
    }

    fn doc(id: u128, type_key: &str, title: &str) -> ObjectDoc {
        ObjectDoc {
            id: Uuid::from_u128(id),
            type_key: type_key.to_owned(),
            title: title.to_owned(),
            icon: None,
            cover: None,
            cover_position: None,
            rev: 1,
            created_at: at(),
            updated_at: at(),
            created_by: me(),
            updated_by: me(),
            trashed_at: None,
            trashed_from: None,
            properties: BTreeMap::new(),
            body: String::new(),
        }
    }

    fn with(values: &[(&str, Value)]) -> ObjectDoc {
        let mut object = doc(9, "plant", "Fern");
        object.properties = values
            .iter()
            .map(|(key, value)| ((*key).to_owned(), value.clone()))
            .collect();
        object
    }

    fn text(s: &str) -> Value {
        Value::Text(s.to_owned())
    }

    fn list(items: &[&str]) -> Value {
        Value::List(items.iter().map(|item| (*item).to_owned()).collect())
    }

    fn problems(result: Result<(), Vec<CoreError>>) -> Vec<String> {
        let errors = result.expect_err("expected a validation failure");
        errors.iter().map(ToString::to_string).collect()
    }

    #[track_caller]
    fn valid(result: Result<(), Vec<CoreError>>) {
        if let Err(errors) = result {
            let messages: Vec<String> = errors.iter().map(ToString::to_string).collect();
            panic!("expected valid, got {messages:?}");
        }
    }

    fn condition(property: &str, condition: CondOp, value: Option<Value>) -> Condition {
        Condition {
            property: property.to_owned(),
            condition,
            value,
        }
    }

    #[test]
    fn a_well_formed_object_passes() {
        let fixture = Fixture::new();
        let monster = Uuid::from_u128(2).to_string();
        valid(validate_object(
            &fixture.schema(),
            &with(&[
                ("room", text("Kitchen")),
                ("count", Value::Number(3.0)),
                ("done", Value::Bool(true)),
                ("watered", text("2026-10-17")),
                ("seen", text("2026-10-17T12:00:00Z")),
                ("link", text("https://example.test/monstera")),
                ("mail", text("fern@example.test")),
                ("status", text("todo")),
                ("tags", list(&["a", "b"])),
                ("related", text(monster.as_str())),
                ("many", list(&[monster.as_str()])),
            ]),
        ));
    }

    #[test]
    fn an_unknown_type_stops_at_the_type() {
        let fixture = Fixture::new();
        let mut object = doc(9, "fern", "Fern");
        object.properties.insert("ghost".to_owned(), text("x"));
        assert_eq!(
            problems(validate_object(&fixture.schema(), &object)),
            vec!["invalid type: unknown type fern"]
        );
    }

    #[test]
    fn a_title_must_not_be_empty_or_longer_than_the_limit() {
        let fixture = Fixture::new();
        let mut long = doc(9, "plant", &"a".repeat(MAX_TITLE_LEN + 1));
        long.properties.insert("room".to_owned(), text("Kitchen"));
        assert_eq!(
            problems(validate_object(&fixture.schema(), &long)),
            vec!["invalid title: keep it under 200 characters"]
        );

        let mut blank = doc(9, "plant", "   ");
        blank.properties.insert("room".to_owned(), text("Kitchen"));
        assert_eq!(
            problems(validate_object(&fixture.schema(), &blank)),
            vec!["invalid title: must not be empty"]
        );

        let mut exact = doc(9, "plant", &"a".repeat(MAX_TITLE_LEN));
        exact.properties.insert("room".to_owned(), text("Kitchen"));
        valid(validate_object(&fixture.schema(), &exact));
    }

    #[test]
    fn a_property_named_after_reserved_frontmatter_is_refused() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("Kitchen")), ("updated_at", text("x"))])
            )),
            vec!["invalid updated_at: is a reserved frontmatter key"]
        );
    }

    #[test]
    fn a_property_the_type_does_not_list_is_refused() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("Kitchen")), ("off_type", text("x"))])
            )),
            vec!["invalid off_type: is not a property of type plant"]
        );
    }

    #[test]
    fn an_unknown_property_is_refused() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("Kitchen")), ("ghost", text("x"))])
            )),
            vec!["invalid ghost: unknown property"]
        );
    }

    #[test]
    fn a_value_of_the_wrong_variant_is_refused() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[
                    ("count", text("three")),
                    ("room", text("Kitchen")),
                    ("tags", text("a")),
                ])
            )),
            vec![
                "invalid count: expected a number, found text",
                "invalid tags: expected a list of option keys, found text",
            ]
        );
    }

    #[test]
    fn an_attachments_value_must_be_a_unique_list_of_stored_paths() {
        let fixture = Fixture::new();
        let hash = "a".repeat(64);
        let png = format!("files/{hash}/monstera.png");
        let jpg = format!("files/{hash}/fern.jpg");
        valid(validate_object(
            &fixture.schema(),
            &with(&[("room", text("Kitchen")), ("photos", list(&[&png, &jpg]))]),
        ));

        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[
                    ("room", text("Kitchen")),
                    ("photos", list(&[&png, "monstera.png"])),
                ])
            )),
            vec!["invalid photos: expected a list of file paths"]
        );
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("Kitchen")), ("photos", list(&[&png, &png]))])
            )),
            vec!["invalid photos: lists the same file twice"]
        );

        let too_many: Vec<String> = (0..=MAX_ATTACHMENTS)
            .map(|n| format!("files/{hash}/file-{n}.png"))
            .collect();
        let too_many: Vec<&str> = too_many.iter().map(String::as_str).collect();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("Kitchen")), ("photos", list(&too_many))])
            )),
            vec!["invalid photos: holds at most 200 files"]
        );
    }

    /// The fixture plus one formula property (`days`) and one list rollup
    /// (`titles`), both carried by the plant type.
    fn computed_fixture() -> Fixture {
        let mut fixture = Fixture::new();
        let mut days = property("days", PropertyFormat::Number);
        days.compute = Some(ComputeDef {
            kind: ComputeKind::Formula,
            expression: Some("1 + 1".to_owned()),
            relation: None,
            property: None,
            aggregate: None,
            filter: None,
        });
        let mut titles = property("titles", PropertyFormat::List);
        titles.compute = Some(ComputeDef {
            kind: ComputeKind::Rollup,
            expression: None,
            relation: Some("related".to_owned()),
            property: Some("title".to_owned()),
            aggregate: Some(Aggregate::List),
            filter: None,
        });
        for def in [days, titles] {
            let key = def.key.clone();
            fixture.properties.insert(key.clone(), def);
            fixture
                .types
                .get_mut("plant")
                .unwrap()
                .properties
                .push(TypeProperty {
                    key,
                    required: false,
                    featured: false,
                    default: None,
                });
        }
        fixture
    }

    #[test]
    fn a_stored_value_on_a_computed_key_is_refused() {
        let fixture = computed_fixture();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("Kitchen")), ("days", Value::Number(4.0))])
            )),
            vec!["invalid days: is computed and read-only"]
        );
    }

    #[test]
    fn a_required_computed_member_is_refused() {
        let fixture = computed_fixture();
        let def = &fixture.types["plant"];
        let mut checked = def.clone();
        for member in &mut checked.properties {
            if member.key == "days" {
                member.required = true;
            }
        }
        assert_eq!(
            problems(validate_members(&fixture.schema(), &checked)),
            vec!["invalid days: a calculated property cannot be required"]
        );
    }

    /// The type with one member's default set, leaving the rest as they are.
    fn with_default(def: &TypeDef, key: &str, value: Value) -> TypeDef {
        let mut checked = def.clone();
        for member in &mut checked.properties {
            if member.key == key {
                member.default = Some(value.clone());
            }
        }
        checked
    }

    #[test]
    fn a_member_default_is_checked_as_a_stored_value() {
        let fixture = Fixture::new();
        let def = &fixture.types["plant"];
        let schema = fixture.schema();
        let plant = Uuid::from_u128(2).to_string();
        let tree = Uuid::from_u128(3).to_string();
        let gone = Uuid::from_u128(99).to_string();

        for (key, value) in [
            ("room", text("Kitchen")),
            ("count", Value::Number(0.0)),
            ("done", Value::Bool(true)),
            ("status", text("todo")),
            ("related", text(&plant)),
        ] {
            valid(validate_members(&schema, &with_default(def, key, value)));
        }

        assert_eq!(
            problems(validate_members(
                &schema,
                &with_default(def, "room", Value::Number(3.0))
            )),
            vec!["invalid room: expected text, found a number"]
        );
        assert_eq!(
            problems(validate_members(
                &schema,
                &with_default(def, "status", text("archived"))
            )),
            vec!["invalid status: unknown option archived"]
        );
        assert_eq!(
            problems(validate_members(
                &schema,
                &with_default(def, "related", text(&tree))
            )),
            vec!["invalid related: the linked record is a tree, not a plant".to_owned()]
        );
        assert_eq!(
            problems(validate_members(
                &schema,
                &with_default(def, "related", text(&gone))
            )),
            vec!["invalid related: the default record does not exist".to_owned()]
        );
    }

    #[test]
    fn a_default_on_a_calculated_or_unique_member_is_refused() {
        let fixture = computed_fixture();
        let def = &fixture.types["plant"];
        assert_eq!(
            problems(validate_members(
                &fixture.schema(),
                &with_default(def, "days", Value::Number(1.0))
            )),
            vec!["invalid days: a calculated property cannot have a default"]
        );
        // A `list` result is calculated too, so it carries no default either.
        assert_eq!(
            problems(validate_members(
                &fixture.schema(),
                &with_default(def, "titles", list(&["Fern"]))
            )),
            vec!["invalid titles: a calculated property cannot have a default"]
        );

        let mut properties = fixture.properties.clone();
        properties
            .get_mut("count")
            .expect("count is defined")
            .validation = Some(ValidationDef {
            min: Some(Value::Number(0.0)),
            ..ValidationDef::default()
        });
        let schema = Schema {
            types: &fixture.types,
            properties: &properties,
            schedule_properties: &SCHEDULE_PROPERTIES,
            objects: &fixture.objects,
            trash: &fixture.trash,
        };
        assert_eq!(
            problems(validate_members(
                &schema,
                &with_default(def, "count", Value::Number(-1.0))
            )),
            vec!["invalid count: must be at least 0"]
        );

        let mut properties = fixture.properties.clone();
        properties
            .get_mut("room")
            .expect("room is defined")
            .validation = Some(ValidationDef {
            unique: true,
            ..ValidationDef::default()
        });
        let schema = Schema {
            types: &fixture.types,
            properties: &properties,
            schedule_properties: &SCHEDULE_PROPERTIES,
            objects: &fixture.objects,
            trash: &fixture.trash,
        };
        assert_eq!(
            problems(validate_members(
                &schema,
                &with_default(def, "room", text("Kitchen"))
            )),
            vec!["invalid room: a unique property cannot have a default"]
        );
    }

    #[test]
    fn a_list_column_filters_only_by_contains_or_emptyness() {
        let fixture = computed_fixture();
        let def = &fixture.types["plant"];
        let filter = |condition| Filter {
            op: FilterOp::And,
            conditions: vec![condition],
        };
        valid(validate_filter(
            &fixture.schema(),
            def,
            &filter(condition("titles", CondOp::Contains, Some(text("Fern")))),
        ));
        valid(validate_filter(
            &fixture.schema(),
            def,
            &filter(condition("titles", CondOp::IsEmpty, None)),
        ));
        assert_eq!(
            problems(validate_filter(
                &fixture.schema(),
                def,
                &filter(condition("titles", CondOp::Equal, Some(text("Fern")))),
            )),
            vec!["invalid titles: supports only contains, not_contains, is_empty and is_not_empty"]
        );
        assert_eq!(
            problems(validate_filter(
                &fixture.schema(),
                def,
                &filter(condition(
                    "titles",
                    CondOp::Contains,
                    Some(Value::Number(1.0))
                )),
            )),
            vec!["invalid titles: expects a single text value"]
        );
    }

    #[test]
    fn attachments_filter_only_by_emptyness() {
        let fixture = Fixture::new();
        let def = &fixture.types["plant"];
        let filter = |condition| Filter {
            op: FilterOp::And,
            conditions: vec![condition],
        };
        valid(validate_filter(
            &fixture.schema(),
            def,
            &filter(condition("photos", CondOp::IsEmpty, None)),
        ));
        valid(validate_filter(
            &fixture.schema(),
            def,
            &filter(condition("photos", CondOp::IsNotEmpty, None)),
        ));
        assert_eq!(
            problems(validate_filter(
                &fixture.schema(),
                def,
                &filter(condition("photos", CondOp::Contains, Some(text("x")))),
            )),
            vec!["invalid photos: supports only is_empty and is_not_empty"]
        );
    }

    #[test]
    fn a_file_or_image_value_must_name_a_stored_path() {
        let guide = property("guide", PropertyFormat::File);
        let photo = property("photo", PropertyFormat::Image);
        let def = TypeDef {
            key: "plant".to_owned(),
            name: "Plant".to_owned(),
            name_plural: "Plants".to_owned(),
            icon: None,
            description: String::new(),
            schedule: false,
            schedule_labels: Default::default(),
            properties: vec![
                TypeProperty {
                    key: "guide".to_owned(),
                    required: false,
                    featured: false,
                    default: None,
                },
                TypeProperty {
                    key: "photo".to_owned(),
                    required: false,
                    featured: false,
                    default: None,
                },
            ],
            views: vec![ViewDef {
                key: "all".to_owned(),
                name: "All".to_owned(),
                kind: ViewKind::Table,
                sorts: Vec::new(),
                filter: Filter {
                    op: FilterOp::And,
                    conditions: Vec::new(),
                },
                columns: vec![TITLE_KEY.to_owned()],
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
            }],
            default_view: "all".to_owned(),
            layout: None,
        };
        let properties = BTreeMap::from([("guide".to_owned(), guide), ("photo".to_owned(), photo)]);
        let types = BTreeMap::from([("plant".to_owned(), def)]);
        let objects = BTreeMap::new();
        let schema = Schema {
            types: &types,
            properties: &properties,
            schedule_properties: &SCHEDULE_PROPERTIES,
            objects: &objects,
            trash: &objects,
        };
        let hash = "a".repeat(64);
        let image = format!("files/{hash}/monstera-photo.png");
        let document = format!("files/{hash}/care-guide.pdf");

        valid(validate_object(
            &schema,
            &with(&[("guide", text(&document)), ("photo", text(&image))]),
        ));

        let mut covered = with(&[]);
        covered.cover = Some(image.clone());
        covered.cover_position = Some("61% 38%".to_owned());
        valid(validate_object(&schema, &covered));

        let mut bad_position = with(&[]);
        bad_position.cover = Some(image.clone());
        bad_position.cover_position = Some("left".to_owned());
        assert_eq!(
            problems(validate_object(&schema, &bad_position)),
            vec!["invalid cover_position: expected two percentages, for example 50% 35%"]
        );

        let mut position_without_cover = with(&[]);
        position_without_cover.cover_position = Some("50% 50%".to_owned());
        assert_eq!(
            problems(validate_object(&schema, &position_without_cover)),
            vec!["invalid cover_position: requires a cover"]
        );

        let mut bad_cover = with(&[]);
        bad_cover.cover = Some("../../etc/passwd".to_owned());
        assert_eq!(
            problems(validate_object(&schema, &bad_cover)),
            vec!["invalid cover: expected a file path"]
        );

        assert_eq!(
            problems(validate_object(
                &schema,
                &with(&[
                    ("guide", text("notes/care.txt")),
                    ("photo", text(&document)),
                ])
            )),
            vec![
                "invalid guide: expected a file path",
                "invalid photo: expected an image path",
            ]
        );
    }

    #[test]
    fn a_malformed_recurrence_is_refused() {
        let fixture = Fixture::new();
        let bad = Value::Recurrence(Recurrence {
            kind: RecurrenceKind::Days,
            every: 0,
            weekday: None,
            day: None,
        });
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("Kitchen")), ("repeat", bad)])
            )),
            vec!["invalid recurrence: the interval must be between 1 and 1000"]
        );

        let good = Value::Recurrence(Recurrence {
            kind: RecurrenceKind::Weekly,
            every: 2,
            weekday: Some(1),
            day: None,
        });
        valid(validate_object(
            &fixture.schema(),
            &with(&[("room", text("Kitchen")), ("repeat", good)]),
        ));
    }

    #[test]
    fn unparseable_dates_urls_and_emails_are_refused() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[
                    ("room", text("Kitchen")),
                    ("watered", text("2026-13-45")),
                    ("seen", text("yesterday")),
                    ("link", text("example.test")),
                    ("mail", text("fern at example")),
                ])
            )),
            vec![
                "invalid link: expected a URL",
                "invalid mail: expected an email address",
                "invalid seen: expected an RFC 3339 datetime",
                "invalid watered: expected a YYYY-MM-DD date",
            ]
        );
    }

    #[test]
    fn an_unknown_option_is_refused() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[
                    ("room", text("Kitchen")),
                    ("status", text("later")),
                    ("tags", list(&["a", "z"])),
                ])
            )),
            vec![
                "invalid status: unknown option later",
                "invalid tags: unknown option z",
            ]
        );
    }

    #[test]
    fn a_multi_relation_must_hold_a_list_and_a_single_one_a_string() {
        let fixture = Fixture::new();
        let monster = Uuid::from_u128(2).to_string();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[
                    ("room", text("Kitchen")),
                    ("many", text(monster.as_str())),
                    ("related", list(&[monster.as_str()])),
                ])
            )),
            vec![
                "invalid many: expected an object id or a list of them, found text",
                "invalid related: expected an object id or a list of them, found a list",
            ]
        );
    }

    #[test]
    fn a_relation_string_must_be_an_object_id() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("Kitchen")), ("related", text("fern"))])
            )),
            vec!["invalid related: \"fern\" is not an object id"]
        );
    }

    #[test]
    fn a_relation_to_a_missing_object_is_reported_not_refused() {
        // A purged or copied target must not make an unrelated edit impossible.
        let fixture = Fixture::new();
        let target = Uuid::from_u128(99);
        let object = with(&[
            ("room", text("Kitchen")),
            ("related", text(&target.to_string())),
        ]);
        valid(validate_object(&fixture.schema(), &object));
        assert_eq!(missing_relations(&fixture.schema(), &object), vec![target]);
    }

    #[test]
    fn a_trashed_target_is_not_dangling() {
        let mut fixture = Fixture::new();
        let mut gone = doc(4, "plant", "Ficus");
        gone.trashed_at = Some(at());
        gone.trashed_from = Some("objects/plant/ficus.md".to_owned());
        fixture.trash.insert(gone.id, gone);

        let object = with(&[
            ("room", text("Kitchen")),
            ("related", text(&Uuid::from_u128(4).to_string())),
        ]);
        assert!(dangling_relations(&fixture.schema(), &object).is_empty());
        assert!(missing_relations(&fixture.schema(), &object).is_empty());
    }

    #[test]
    fn a_relation_to_the_wrong_type_is_refused() {
        let fixture = Fixture::new();
        let oak = Uuid::from_u128(3);
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[
                    ("room", text("Kitchen")),
                    ("related", text(&oak.to_string()))
                ])
            )),
            vec!["invalid related: the linked record is a tree, not a plant".to_owned()]
        );
    }

    /// Adds one `member` property to the plant type's library and its members.
    fn add_member(fixture: &mut Fixture, key: &str, multi: bool) {
        let mut def = property(key, PropertyFormat::Member);
        def.multi = multi;
        fixture.properties.insert(key.to_owned(), def);
        fixture
            .types
            .get_mut("plant")
            .expect("the plant type")
            .properties
            .push(TypeProperty {
                key: key.to_owned(),
                required: false,
                featured: false,
                default: None,
            });
    }

    #[test]
    fn a_member_holds_one_account_id_or_a_list() {
        let mut fixture = Fixture::new();
        add_member(&mut fixture, "caretaker", false);
        add_member(&mut fixture, "helpers", true);
        let person = Uuid::from_u128(7).to_string();
        valid(validate_object(
            &fixture.schema(),
            &with(&[
                ("room", text("Kitchen")),
                ("caretaker", text(&person)),
                ("helpers", list(&[person.as_str()])),
            ]),
        ));
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[
                    ("room", text("Kitchen")),
                    ("caretaker", list(&[person.as_str()])),
                    ("helpers", text(&person)),
                ])
            )),
            vec![
                "invalid caretaker: expected an account id or a list of them, found a list",
                "invalid helpers: expected an account id or a list of them, found text",
            ]
        );
    }

    #[test]
    fn a_member_id_must_be_an_account_id() {
        let mut fixture = Fixture::new();
        add_member(&mut fixture, "caretaker", false);
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("Kitchen")), ("caretaker", text("fern"))])
            )),
            vec!["invalid caretaker: \"fern\" is not an account id"]
        );
    }

    #[test]
    fn a_removed_member_keeps_their_id() {
        // Membership is the accounts database's; a stale id must never make an
        // unrelated edit impossible, exactly as a dangling relation does not.
        let mut fixture = Fixture::new();
        add_member(&mut fixture, "caretaker", false);
        let former = Uuid::from_u128(99);
        valid(validate_object(
            &fixture.schema(),
            &with(&[
                ("room", text("Kitchen")),
                ("caretaker", text(&former.to_string())),
            ]),
        ));
    }

    #[test]
    fn a_member_default_must_be_an_account_id() {
        let mut fixture = Fixture::new();
        add_member(&mut fixture, "caretaker", false);
        let mut def = fixture.types["plant"].clone();
        let assign = |def: &mut TypeDef, default: Value| {
            let member = def
                .properties
                .iter_mut()
                .find(|member| member.key == "caretaker")
                .expect("the member was added");
            member.default = Some(default);
        };
        assign(&mut def, text("fern"));
        assert_eq!(
            problems(validate_members(&fixture.schema(), &def)),
            vec!["invalid caretaker: \"fern\" is not an account id"]
        );
        assign(&mut def, text(&Uuid::from_u128(7).to_string()));
        valid(validate_members(&fixture.schema(), &def));
    }

    #[test]
    fn required_must_hold_something() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_object(&fixture.schema(), &with(&[]))),
            vec!["invalid room: is required"]
        );
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("  "))])
            )),
            vec!["invalid room: is required"]
        );
    }

    #[test]
    fn an_empty_title_is_refused() {
        let fixture = Fixture::new();
        let mut object = with(&[("room", text("Kitchen"))]);
        object.title = " ".to_owned();
        assert_eq!(
            problems(validate_object(&fixture.schema(), &object)),
            vec!["invalid title: must not be empty"]
        );
    }

    #[test]
    fn every_error_is_reported_at_once() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[
                    ("count", text("three")),
                    ("ghost", text("x")),
                    ("status", text("later")),
                ])
            )),
            vec![
                "invalid count: expected a number, found text",
                "invalid ghost: unknown property",
                "invalid status: unknown option later",
                "invalid room: is required",
            ]
        );
    }

    fn plant(fixture: &Fixture) -> &TypeDef {
        fixture.types.get("plant").expect("plant type")
    }

    fn view(key: &str, name: &str, kind: ViewKind) -> ViewDef {
        ViewDef {
            key: key.to_owned(),
            name: name.to_owned(),
            kind,
            filter: filter(Vec::new()),
            sorts: Vec::new(),
            columns: vec![TITLE_KEY.to_owned()],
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

    /// The fixture's type with a different view list.
    fn type_with(fixture: &Fixture, views: Vec<ViewDef>) -> TypeDef {
        TypeDef {
            default_view: views.first().expect("at least one view").key.clone(),
            views,
            ..plant(fixture).clone()
        }
    }

    fn view_errors(fixture: &Fixture, def: &TypeDef) -> Vec<String> {
        validate_views(&fixture.schema(), def)
            .iter()
            .map(ToString::to_string)
            .collect()
    }

    #[track_caller]
    fn views_valid(fixture: &Fixture, def: &TypeDef) {
        let errors = view_errors(fixture, def);
        assert!(errors.is_empty(), "expected valid views, got {errors:?}");
    }

    #[test]
    fn a_valid_view_of_each_kind_passes() {
        let fixture = Fixture::new();
        let mut table = view("table", "Table", ViewKind::Table);
        table.columns = vec![TITLE_KEY.to_owned(), "room".to_owned()];
        table.widths.insert(TITLE_KEY.to_owned(), 280);
        let mut board = view("board", "Board", ViewKind::Board);
        board.group_by = Some("status".to_owned());
        let mut gallery = view("gallery", "Gallery", ViewKind::Gallery);
        gallery.cover = Some("room".to_owned());
        let mut calendar = view("calendar", "Calendar", ViewKind::Calendar);
        calendar.columns.clear();
        calendar.date_property = Some("watered".to_owned());

        views_valid(
            &fixture,
            &type_with(&fixture, vec![table, board, gallery, calendar]),
        );
    }

    #[test]
    fn view_keys_and_names_are_unique() {
        let fixture = Fixture::new();
        let duplicate_keys = type_with(
            &fixture,
            vec![
                view("all", "All", ViewKind::Table),
                view("all", "Everything", ViewKind::Table),
            ],
        );
        assert!(
            view_errors(&fixture, &duplicate_keys)
                .contains(&"invalid views.all.key: is used by more than one view".to_owned())
        );

        let duplicate_names = type_with(
            &fixture,
            vec![
                view("all", "All", ViewKind::Table),
                view("everything", "ALL", ViewKind::Table),
            ],
        );
        assert!(
            view_errors(&fixture, &duplicate_names).contains(
                &"invalid views.everything.name: is used by more than one view".to_owned()
            )
        );
    }

    #[test]
    fn a_type_has_a_default_a_count_and_nonempty_names() {
        let fixture = Fixture::new();
        let mut missing_default = type_with(&fixture, vec![view("all", "All", ViewKind::Table)]);
        missing_default.default_view = "todo".to_owned();
        assert!(
            view_errors(&fixture, &missing_default)
                .contains(&"invalid default_view: names no view: todo".to_owned())
        );

        let many: Vec<ViewDef> = (0..=MAX_VIEWS)
            .map(|n| view(&format!("view_{n}"), &format!("View {n}"), ViewKind::Table))
            .collect();
        assert!(
            view_errors(&fixture, &type_with(&fixture, many)).contains(&format!(
                "invalid views: must hold between 1 and {MAX_VIEWS} views"
            ))
        );

        let blank_name = type_with(&fixture, vec![view("all", "   ", ViewKind::Table)]);
        assert!(
            view_errors(&fixture, &blank_name)
                .contains(&"invalid views.all.name: must be 1 to 80 characters".to_owned())
        );
    }

    #[test]
    fn columns_start_with_title_and_list_members_once() {
        let fixture = Fixture::new();
        let mut empty = view("all", "All", ViewKind::Table);
        empty.columns.clear();
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![empty]))
                .contains(&"invalid views.all.columns: must start with title".to_owned())
        );

        let mut duplicate = view("all", "All", ViewKind::Table);
        duplicate.columns = vec![TITLE_KEY.to_owned(), "room".to_owned(), "room".to_owned()];
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![duplicate]))
                .contains(&"invalid views.all.columns: lists room more than once".to_owned())
        );

        let mut ghost = view("all", "All", ViewKind::Table);
        ghost.columns = vec![TITLE_KEY.to_owned(), "ghost".to_owned()];
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![ghost]))
                .contains(&"invalid views.all.columns: names no member: ghost".to_owned())
        );
    }

    #[test]
    fn widths_belong_to_visible_columns_and_stay_in_range() {
        let fixture = Fixture::new();
        let mut hidden = view("all", "All", ViewKind::Table);
        hidden.widths.insert("room".to_owned(), 200);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![hidden])).contains(
                &"invalid views.all.widths.room: is not a column of this view".to_owned()
            )
        );

        for width in [MIN_COLUMN_WIDTH - 1, MAX_COLUMN_WIDTH + 1] {
            let mut out_of_range = view("all", "All", ViewKind::Table);
            out_of_range.widths.insert(TITLE_KEY.to_owned(), width);
            assert!(view_errors(&fixture, &type_with(&fixture, vec![out_of_range])).contains(&format!(
                "invalid views.all.widths.title: must be {MIN_COLUMN_WIDTH} to {MAX_COLUMN_WIDTH} pixels"
            )));
        }

        let mut board = view("board", "Board", ViewKind::Board);
        board.group_by = Some("status".to_owned());
        board.widths.insert(TITLE_KEY.to_owned(), 200);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![board]))
                .contains(&"invalid views.board.widths: belongs to table views only".to_owned())
        );
    }

    #[test]
    fn the_footer_switches_belong_to_tables_and_name_visible_columns() {
        let fixture = Fixture::new();
        let mut table = view("all", "All", ViewKind::Table);
        table.columns = vec![TITLE_KEY.to_owned(), "room".to_owned()];
        table.footer = Some(false);
        table.footer_hidden = vec![TITLE_KEY.to_owned(), "room".to_owned()];
        views_valid(&fixture, &type_with(&fixture, vec![table]));

        let mut ghost = view("all", "All", ViewKind::Table);
        ghost.footer_hidden = vec!["ghost".to_owned()];
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![ghost])).contains(
                &"invalid views.all.footer_hidden.ghost: is not a column of this view".to_owned()
            )
        );

        let mut twice = view("all", "All", ViewKind::Table);
        twice.columns = vec![TITLE_KEY.to_owned(), "room".to_owned()];
        twice.footer_hidden = vec!["room".to_owned(), "room".to_owned()];
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![twice]))
                .contains(&"invalid views.all.footer_hidden.room: is listed twice".to_owned())
        );

        let mut chosen = view("all", "All", ViewKind::Table);
        chosen.columns = vec![TITLE_KEY.to_owned(), "room".to_owned(), "count".to_owned()];
        chosen
            .footer_summary
            .insert(TITLE_KEY.to_owned(), SummaryKind::Rows);
        chosen
            .footer_summary
            .insert("room".to_owned(), SummaryKind::Distinct);
        chosen
            .footer_summary
            .insert("count".to_owned(), SummaryKind::Highest);
        views_valid(&fixture, &type_with(&fixture, vec![chosen]));

        let mut ghost_summary = view("all", "All", ViewKind::Table);
        ghost_summary
            .footer_summary
            .insert("ghost".to_owned(), SummaryKind::Distinct);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![ghost_summary])).contains(
                &"invalid views.all.footer_summary.ghost: is not a column of this view".to_owned()
            )
        );

        let mut wrong_measure = view("all", "All", ViewKind::Table);
        wrong_measure.columns = vec![TITLE_KEY.to_owned(), "count".to_owned()];
        wrong_measure
            .footer_summary
            .insert("count".to_owned(), SummaryKind::Distinct);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![wrong_measure])).contains(
                &"invalid views.all.footer_summary.count: does not fit this column's format"
                    .to_owned()
            )
        );

        let mut board = view("board", "Board", ViewKind::Board);
        board.group_by = Some("status".to_owned());
        board.footer = Some(false);
        board.footer_hidden = vec![TITLE_KEY.to_owned()];
        board
            .footer_summary
            .insert(TITLE_KEY.to_owned(), SummaryKind::Rows);
        let errors = view_errors(&fixture, &type_with(&fixture, vec![board]));
        assert!(
            errors.contains(&"invalid views.board.footer: belongs to table views only".to_owned())
        );
        assert!(
            errors.contains(
                &"invalid views.board.footer_hidden: belongs to table views only".to_owned()
            ),
            "{errors:?}"
        );
        assert!(
            errors.contains(
                &"invalid views.board.footer_summary: belongs to table views only".to_owned()
            ),
            "{errors:?}"
        );

        let mut calendar = view("calendar", "Calendar", ViewKind::Calendar);
        calendar.columns.clear();
        calendar.date_property = Some("watered".to_owned());
        calendar.footer = Some(true);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![calendar]))
                .contains(&"invalid views.calendar.footer: belongs to table views only".to_owned())
        );
    }

    #[test]
    fn a_display_is_the_property_formats_it_belongs_to_and_its_range() {
        let mut number = property("count", PropertyFormat::Number);
        number.display = Some(DisplayDef {
            align: Some(Align::Right),
            currency: Some("USD".to_owned()),
            decimals: Some(MAX_DECIMALS),
            grouping: Some(false),
        });
        assert!(validate_display(&number).is_empty());

        for field in ["currency", "decimals", "grouping"] {
            let mut text = property("room", PropertyFormat::Text);
            text.display = Some(match field {
                "currency" => DisplayDef {
                    currency: Some("USD".to_owned()),
                    ..DisplayDef::default()
                },
                "decimals" => DisplayDef {
                    decimals: Some(2),
                    ..DisplayDef::default()
                },
                _ => DisplayDef {
                    grouping: Some(true),
                    ..DisplayDef::default()
                },
            });
            assert_eq!(
                validate_display(&text)
                    .iter()
                    .map(ToString::to_string)
                    .collect::<Vec<_>>(),
                vec![format!(
                    "invalid display.{field}: belongs to number properties only"
                )],
                "{field}"
            );
        }

        let mut too_many = property("count", PropertyFormat::Number);
        too_many.display = Some(DisplayDef {
            decimals: Some(MAX_DECIMALS + 1),
            ..DisplayDef::default()
        });
        assert_eq!(
            validate_display(&too_many)
                .iter()
                .map(ToString::to_string)
                .collect::<Vec<_>>(),
            vec![format!(
                "invalid display.decimals: must be 0 to {MAX_DECIMALS}"
            )]
        );

        for code in ["usd", "USDX", "US", "U$D"] {
            let mut bad_code = property("count", PropertyFormat::Number);
            bad_code.display = Some(DisplayDef {
                currency: Some(code.to_owned()),
                ..DisplayDef::default()
            });
            assert_eq!(
                validate_display(&bad_code)
                    .iter()
                    .map(ToString::to_string)
                    .collect::<Vec<_>>(),
                vec![
                    "invalid display.currency: must be an ISO 4217 code: three uppercase letters"
                        .to_owned()
                ],
                "{code}"
            );
        }

        let mut align_only = property("room", PropertyFormat::Text);
        align_only.display = Some(DisplayDef {
            align: Some(Align::Left),
            ..DisplayDef::default()
        });
        assert!(validate_display(&align_only).is_empty());
    }

    /// Validation errors as their display text, in the order they were found.
    fn validation_messages(property: &PropertyDef) -> Vec<String> {
        validate_validation(property)
            .iter()
            .map(ToString::to_string)
            .collect()
    }

    #[test]
    fn a_validation_block_is_the_property_formats_it_belongs_to() {
        let mut number = property("count", PropertyFormat::Number);
        number.validation = Some(ValidationDef {
            min: Some(Value::Number(0.0)),
            max: Some(Value::Number(500.0)),
            ..ValidationDef::default()
        });
        assert!(validate_validation(&number).is_empty());

        let mut date = property("watered", PropertyFormat::Date);
        date.validation = Some(ValidationDef {
            min: Some(text("2026-01-01")),
            max: Some(text("2026-12-31")),
            ..ValidationDef::default()
        });
        assert!(validate_validation(&date).is_empty());

        let mut text_bound = property("room", PropertyFormat::Text);
        text_bound.validation = Some(ValidationDef {
            min: Some(Value::Number(0.0)),
            ..ValidationDef::default()
        });
        assert_eq!(
            validation_messages(&text_bound),
            vec!["invalid validation.min: belongs to number and date properties only"]
        );

        let mut number_pattern = property("count", PropertyFormat::Number);
        number_pattern.validation = Some(ValidationDef {
            pattern: Some("^[0-9]+$".to_owned()),
            ..ValidationDef::default()
        });
        assert_eq!(
            validation_messages(&number_pattern),
            vec!["invalid validation.pattern: belongs to text, url and email properties only"]
        );

        let mut bad_date = property("watered", PropertyFormat::Date);
        bad_date.validation = Some(ValidationDef {
            min: Some(text("2026-13-45")),
            ..ValidationDef::default()
        });
        assert_eq!(
            validation_messages(&bad_date),
            vec!["invalid validation.min: expects a YYYY-MM-DD date"]
        );

        let mut inverted = property("count", PropertyFormat::Number);
        inverted.validation = Some(ValidationDef {
            min: Some(Value::Number(10.0)),
            max: Some(Value::Number(5.0)),
            ..ValidationDef::default()
        });
        assert_eq!(
            validation_messages(&inverted),
            vec!["invalid validation.min: must not be greater than validation.max"]
        );

        let mut multi = property("tags", PropertyFormat::MultiSelect);
        multi.validation = Some(ValidationDef {
            unique: true,
            ..ValidationDef::default()
        });
        assert_eq!(
            validation_messages(&multi),
            vec!["invalid validation.unique: needs a single value"]
        );

        let mut computed = property("total", PropertyFormat::Number);
        computed.compute = Some(ComputeDef {
            kind: ComputeKind::Formula,
            expression: Some("1".to_owned()),
            relation: None,
            property: None,
            aggregate: None,
            filter: None,
        });
        computed.validation = Some(ValidationDef {
            unique: true,
            ..ValidationDef::default()
        });
        assert_eq!(
            validation_messages(&computed),
            vec!["invalid validation: a calculated property cannot be validated"]
        );

        let mut long = property("room", PropertyFormat::Text);
        long.validation = Some(ValidationDef {
            pattern: Some("a".repeat(MAX_PATTERN_LEN + 1)),
            ..ValidationDef::default()
        });
        assert_eq!(
            validation_messages(&long),
            vec![format!(
                "invalid validation.pattern: keep it under {MAX_PATTERN_LEN} characters"
            )]
        );

        let mut broken = property("room", PropertyFormat::Text);
        broken.validation = Some(ValidationDef {
            pattern: Some("[A-Z".to_owned()),
            ..ValidationDef::default()
        });
        let refusal = validation_messages(&broken);
        assert_eq!(refusal.len(), 1, "{refusal:?}");
        assert!(
            refusal[0].starts_with("invalid validation.pattern: "),
            "{refusal:?}"
        );
    }

    #[test]
    fn a_value_is_checked_against_its_bounds_and_pattern() {
        let mut fixture = Fixture::new();
        let mut count = property("count", PropertyFormat::Number);
        count.validation = Some(ValidationDef {
            min: Some(Value::Number(0.0)),
            max: Some(Value::Number(500.0)),
            ..ValidationDef::default()
        });
        fixture.properties.insert("count".to_owned(), count);
        let mut room = property("room", PropertyFormat::Text);
        room.validation = Some(ValidationDef {
            pattern: Some("[A-Z]{2}-\\d{4}".to_owned()),
            ..ValidationDef::default()
        });
        fixture.properties.insert("room".to_owned(), room);
        let schema = fixture.schema();

        for count in [0.0, 500.0] {
            valid(validate_object(
                &schema,
                &with(&[("room", text("AB-1042")), ("count", Value::Number(count))]),
            ));
        }
        valid(validate_object(
            &schema,
            &with(&[("room", text("AB-1042"))]),
        ));

        assert_eq!(
            problems(validate_object(
                &schema,
                &with(&[("room", text("AB-1042")), ("count", Value::Number(-5.0))])
            )),
            vec!["invalid count: must be at least 0"]
        );
        assert_eq!(
            problems(validate_object(
                &schema,
                &with(&[("room", text("AB-1042")), ("count", Value::Number(501.0))])
            )),
            vec!["invalid count: must be at most 500"]
        );
        // The pattern is a full match: a matching prefix is not enough.
        assert_eq!(
            problems(validate_object(
                &schema,
                &with(&[("room", text("AB-1042 extra"))])
            )),
            vec!["invalid room: must match [A-Z]{2}-\\d{4}"]
        );
    }

    #[test]
    fn a_relation_filter_refuses_a_target_that_does_not_match() {
        let mut fixture = Fixture::new();
        let mut active = doc(4, "plant", "Budding fig");
        active.properties.insert("status".to_owned(), text("done"));
        fixture.objects.insert(active.id, active);
        let mut related = property("related", PropertyFormat::Relation);
        related.target_type = Some("plant".to_owned());
        related.target_filter = Some(Filter {
            op: FilterOp::And,
            conditions: vec![Condition {
                property: "status".to_owned(),
                condition: CondOp::Equal,
                value: Some(text("done")),
            }],
        });
        fixture.properties.insert("related".to_owned(), related);

        // The Monstera carries no status, so it does not match.
        let target = Uuid::from_u128(2).to_string();
        assert_eq!(
            problems(validate_object(
                &fixture.schema(),
                &with(&[("room", text("study")), ("related", text(&target))])
            )),
            vec![
                "invalid related: linked record \"Monstera\" does not match this relation's filter"
                    .to_owned()
            ]
        );
        // A matching target is accepted, and a target that no longer exists is
        // reported as dangling rather than refused by the filter.
        valid(validate_object(
            &fixture.schema(),
            &with(&[
                ("room", text("study")),
                ("related", text(&Uuid::from_u128(4).to_string())),
            ]),
        ));
        valid(validate_object(
            &fixture.schema(),
            &with(&[
                ("room", text("study")),
                ("related", text(&Uuid::from_u128(99).to_string())),
            ]),
        ));
    }

    #[test]
    fn a_one_to_one_target_names_the_record_that_already_links_it() {
        let mut fixture = Fixture::new();
        let mut related = property("related", PropertyFormat::Relation);
        related.target_type = Some("plant".to_owned());
        related.one_to_one = true;
        fixture.properties.insert("related".to_owned(), related);

        let target = Uuid::from_u128(2).to_string();
        let mut holder = doc(10, "plant", "North bed");
        holder
            .properties
            .insert("related".to_owned(), text(&target));
        fixture.objects.insert(holder.id, holder.clone());

        let mut taken = doc(12, "plant", "South bed");
        taken.properties.insert("related".to_owned(), text(&target));
        let found = conflicts(&fixture.schema(), &taken);
        assert_eq!(found.len(), 1, "{found:?}");
        assert_eq!(found[0].kind, ConflictKind::TargetTaken);
        assert_eq!(found[0].value, text(&target));
        assert_eq!(found[0].holder_title, "North bed");
        assert_eq!(
            found[0].message(),
            "related: Monstera is already linked by \"North bed\""
        );

        // The holder keeps its own target, and a record of another type that
        // links it still occupies it: one source per target, not per type.
        assert!(conflicts(&fixture.schema(), &holder).is_empty());
        let mut tree = doc(13, "tree", "Oak bed");
        tree.properties.insert("related".to_owned(), text(&target));
        assert_eq!(conflicts(&fixture.schema(), &tree).len(), 1);
    }

    #[test]
    fn a_unique_value_names_the_record_that_already_holds_it() {
        let mut fixture = Fixture::new();
        let mut room = property("room", PropertyFormat::Text);
        room.validation = Some(ValidationDef {
            unique: true,
            ..ValidationDef::default()
        });
        fixture.properties.insert("room".to_owned(), room);

        let mut holder = doc(10, "plant", "March invoice");
        holder.properties.insert("room".to_owned(), text("AB-1042"));
        fixture.objects.insert(holder.id, holder.clone());
        let mut other_type = doc(11, "tree", "Oak");
        other_type
            .properties
            .insert("room".to_owned(), text("AB-1042"));
        fixture.objects.insert(other_type.id, other_type);

        // Text compares case-insensitively, and a different type never collides.
        let same = with(&[("room", text("ab-1042"))]);
        let found = conflicts(&fixture.schema(), &same);
        assert_eq!(found.len(), 1, "{found:?}");
        assert_eq!(found[0].kind, ConflictKind::Duplicate);
        assert_eq!(found[0].holder, Uuid::from_u128(10));
        assert_eq!(found[0].holder_title, "March invoice");
        assert_eq!(
            found[0].message(),
            "room must be unique; ab-1042 is already on \"March invoice\""
        );

        // A record never collides with itself, so a save keeps its value.
        let mut itself = doc(12, "plant", "Self");
        itself.properties.insert("room".to_owned(), text("AB-1042"));
        fixture.objects.insert(itself.id, itself.clone());
        assert!(
            conflicts(&fixture.schema(), &itself)
                .iter()
                .all(|conflict| conflict.holder != itself.id)
        );

        // Trash never blocks a write.
        fixture.objects.remove(&itself.id);
        fixture.objects.remove(&holder.id);
        fixture.trash.insert(holder.id, holder);
        let same = with(&[("room", text("AB-1042"))]);
        assert!(conflicts(&fixture.schema(), &same).is_empty());
    }

    #[test]
    fn each_kind_requires_its_own_field_and_ignores_no_other() {
        let fixture = Fixture::new();

        let board = view("board", "Board", ViewKind::Board);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![board]))
                .contains(&"invalid views.board.group_by: is required for a board".to_owned())
        );

        let mut text_group = view("board", "Board", ViewKind::Board);
        text_group.group_by = Some("room".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![text_group]))
                .contains(&"invalid views.board.group_by: must name a select property".to_owned())
        );

        let mut gallery_title = view("gallery", "Gallery", ViewKind::Gallery);
        gallery_title.cover = Some(TITLE_KEY.to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![gallery_title])).contains(
                &"invalid views.gallery.cover: must name a property, not title".to_owned()
            )
        );

        let mut pivot_group = view("pivot", "Pivot", ViewKind::Pivot);
        pivot_group.group_by = Some("status".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![pivot_group]))
                .contains(&"invalid views.pivot.group_by: belongs to board, table, list and timeline views only".to_owned())
        );

        let calendar = view("calendar", "Calendar", ViewKind::Calendar);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![calendar])).contains(
                &"invalid views.calendar.date_property: is required for a calendar".to_owned()
            )
        );

        let mut datetime = view("calendar", "Calendar", ViewKind::Calendar);
        datetime.columns.clear();
        datetime.date_property = Some("seen".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![datetime])).contains(
                &"invalid views.calendar.date_property: must name a date property, not a datetime"
                    .to_owned()
            )
        );

        let mut with_columns = view("calendar", "Calendar", ViewKind::Calendar);
        with_columns.date_property = Some("watered".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![with_columns])).contains(
                &"invalid views.calendar.columns: must be empty for a calendar".to_owned()
            )
        );
    }

    #[test]
    fn filters_and_sorts_are_checked_under_their_view() {
        let fixture = Fixture::new();
        let mut def = type_with(&fixture, vec![view("all", "All", ViewKind::Table)]);
        def.views[0]
            .filter
            .conditions
            .push(condition("ghost", CondOp::Equal, Some(text("x"))));
        def.views[0].sorts.push(Sort {
            property: "ghost".to_owned(),
            direction: Direction::Asc,
            empty: EmptyPlacement::End,
        });
        let errors = view_errors(&fixture, &def);
        assert!(
            errors.contains(
                &"invalid views.all.filter.ghost: is not a property of type plant".to_owned()
            ),
            "{errors:?}"
        );
        assert!(
            errors.contains(
                &"invalid views.all.sorts.ghost: is not a property of type plant".to_owned()
            ),
            "{errors:?}"
        );
    }

    #[test]
    fn dependent_views_name_the_structural_fields() {
        let fixture = Fixture::new();
        let mut board = view("board", "Board", ViewKind::Board);
        board.group_by = Some("room".to_owned());
        let mut calendar = view("calendar", "Calendar", ViewKind::Calendar);
        calendar.columns.clear();
        calendar.date_property = Some("watered".to_owned());
        let mut pivot = view("pivot", "Pivot", ViewKind::Pivot);
        pivot.columns.clear();
        pivot.row_property = Some("room".to_owned());
        let mut tree = view("tree", "Tree", ViewKind::Tree);
        tree.parent_property = Some("room".to_owned());
        let mut timeline = view("timeline", "Timeline", ViewKind::Timeline);
        timeline.columns.clear();
        timeline.date_property = Some("watered".to_owned());
        let mut table = view("table", "Table", ViewKind::Table);
        table.group_by = Some("room".to_owned());
        let def = type_with(
            &fixture,
            vec![table, board, calendar, pivot, tree, timeline],
        );

        assert_eq!(
            dependent_views(&def, "room")
                .iter()
                .map(|view| view.key.as_str())
                .collect::<Vec<_>>(),
            vec!["board", "pivot", "tree"],
            "a table's optional grouping and a cover never block a removal"
        );
        assert_eq!(
            dependent_views(&def, "watered")
                .iter()
                .map(|view| view.key.as_str())
                .collect::<Vec<_>>(),
            vec!["calendar", "timeline"]
        );
        assert!(dependent_views(&def, "status").is_empty());
        // A cover is optional, so it never blocks a removal.
        let mut gallery = view("gallery", "Gallery", ViewKind::Gallery);
        gallery.cover = Some("room".to_owned());
        let with_cover = type_with(&fixture, vec![gallery]);
        assert!(dependent_views(&with_cover, "room").is_empty());
    }

    #[test]
    fn the_new_kinds_carry_their_own_fields() {
        let fixture = Fixture::new();
        let mut list = view("list", "List", ViewKind::List);
        list.columns = vec![TITLE_KEY.to_owned(), "room".to_owned()];
        list.group_by = Some("status".to_owned());
        list.row_height = Some(RowHeight::Regular);
        list.rules = vec![Rule {
            when: filter(vec![condition("room", CondOp::IsEmpty, None)]),
            tone: Tone::Accent,
        }];
        let mut pivot = view("pivot", "Pivot", ViewKind::Pivot);
        pivot.columns.clear();
        pivot.row_property = Some("status".to_owned());
        pivot.metric = Some(Metric {
            kind: SummaryKind::Sum,
            property: "count".to_owned(),
        });
        let mut tree = view("tree", "Tree", ViewKind::Tree);
        tree.columns = vec![TITLE_KEY.to_owned(), "room".to_owned()];
        tree.parent_property = Some("related".to_owned());
        let mut timeline = view("timeline", "Timeline", ViewKind::Timeline);
        timeline.columns.clear();
        timeline.date_property = Some("watered".to_owned());
        timeline.end_date_property = Some("watered".to_owned());
        timeline.group_by = Some("status".to_owned());

        views_valid(
            &fixture,
            &type_with(&fixture, vec![list, pivot, tree, timeline]),
        );
    }

    #[test]
    fn list_and_tree_start_with_title_and_pivot_and_timeline_are_empty() {
        let fixture = Fixture::new();
        let mut list = view("list", "List", ViewKind::List);
        list.columns = vec!["room".to_owned()];
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![list]))
                .contains(&"invalid views.list.columns: must start with title".to_owned())
        );

        let mut tree = view("tree", "Tree", ViewKind::Tree);
        tree.columns = vec!["room".to_owned()];
        tree.parent_property = Some("related".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![tree]))
                .contains(&"invalid views.tree.columns: must start with title".to_owned())
        );

        let mut pivot = view("pivot", "Pivot", ViewKind::Pivot);
        pivot.row_property = Some("status".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![pivot]))
                .contains(&"invalid views.pivot.columns: must be empty for a pivot".to_owned())
        );

        let mut timeline = view("timeline", "Timeline", ViewKind::Timeline);
        timeline.date_property = Some("watered".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![timeline])).contains(
                &"invalid views.timeline.columns: must be empty for a timeline".to_owned()
            )
        );
    }

    #[test]
    fn a_pivot_needs_a_select_row_and_a_metric_that_fits() {
        let fixture = Fixture::new();
        let mut missing = view("rooms", "Rooms", ViewKind::Pivot);
        missing.columns.clear();
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![missing])).contains(
                &"invalid views.rooms.row_property: a pivot needs a select property to pivot on"
                    .to_owned()
            )
        );

        let mut text = view("rooms", "Rooms", ViewKind::Pivot);
        text.columns.clear();
        text.row_property = Some("room".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![text])).contains(
                &"invalid views.rooms.row_property: a pivot needs a select property to pivot on"
                    .to_owned()
            )
        );

        let mut ghost = view("rooms", "Rooms", ViewKind::Pivot);
        ghost.columns.clear();
        ghost.row_property = Some("ghost".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![ghost]))
                .contains(&"invalid views.rooms.row_property: names no member: ghost".to_owned())
        );

        let mut column = view("rooms", "Rooms", ViewKind::Pivot);
        column.columns.clear();
        column.row_property = Some("status".to_owned());
        column.column_property = Some("room".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![column])).contains(
                &"invalid views.rooms.column_property: must name a select property".to_owned()
            )
        );

        let mut title_metric = view("rooms", "Rooms", ViewKind::Pivot);
        title_metric.columns.clear();
        title_metric.row_property = Some("status".to_owned());
        title_metric.metric = Some(Metric {
            kind: SummaryKind::Sum,
            property: TITLE_KEY.to_owned(),
        });
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![title_metric])).contains(
                &"invalid views.rooms.metric: title accepts only the rows measure".to_owned()
            )
        );

        let mut wrong_metric = view("rooms", "Rooms", ViewKind::Pivot);
        wrong_metric.columns.clear();
        wrong_metric.row_property = Some("status".to_owned());
        wrong_metric.metric = Some(Metric {
            kind: SummaryKind::Distinct,
            property: "count".to_owned(),
        });
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![wrong_metric])).contains(
                &"invalid views.rooms.metric: does not fit this property's format".to_owned()
            )
        );

        let mut ghost_metric = view("rooms", "Rooms", ViewKind::Pivot);
        ghost_metric.columns.clear();
        ghost_metric.row_property = Some("status".to_owned());
        ghost_metric.metric = Some(Metric {
            kind: SummaryKind::Sum,
            property: "ghost".to_owned(),
        });
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![ghost_metric])).contains(
                &"invalid views.rooms.metric.property: names no member: ghost".to_owned()
            )
        );
    }

    #[test]
    fn a_tree_parent_is_a_single_relation_to_its_own_type() {
        let fixture = Fixture::new();
        let mut missing = view("family", "Family", ViewKind::Tree);
        missing.columns = vec![TITLE_KEY.to_owned()];
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![missing])).contains(
                &"invalid views.family.parent_property: parent_property must name a single relation to plant"
                    .to_owned()
            )
        );

        let mut many = view("family", "Family", ViewKind::Tree);
        many.parent_property = Some("many".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![many])).contains(
                &"invalid views.family.parent_property: parent_property must name a single relation to plant"
                    .to_owned()
            )
        );

        let mut text = view("family", "Family", ViewKind::Tree);
        text.parent_property = Some("room".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![text])).contains(
                &"invalid views.family.parent_property: parent_property must name a single relation to plant"
                    .to_owned()
            )
        );

        let mut ghost = view("family", "Family", ViewKind::Tree);
        ghost.parent_property = Some("ghost".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![ghost])).contains(
                &"invalid views.family.parent_property: names no member: ghost".to_owned()
            )
        );

        let mut table = view("all", "All", ViewKind::Table);
        table.parent_property = Some("related".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![table])).contains(
                &"invalid views.all.parent_property: belongs to tree views only".to_owned()
            )
        );
    }

    #[test]
    fn a_timeline_needs_dates_and_owns_no_rules() {
        let fixture = Fixture::new();
        let mut missing = view("season", "Season", ViewKind::Timeline);
        missing.columns.clear();
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![missing])).contains(
                &"invalid views.season.date_property: is required for a timeline".to_owned()
            )
        );

        let mut datetime = view("season", "Season", ViewKind::Timeline);
        datetime.columns.clear();
        datetime.date_property = Some("seen".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![datetime])).contains(
                &"invalid views.season.date_property: must name a date property, not a datetime"
                    .to_owned()
            )
        );

        let mut text = view("season", "Season", ViewKind::Timeline);
        text.columns.clear();
        text.date_property = Some("room".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![text])).contains(
                &"invalid views.season.date_property: must name a date property".to_owned()
            )
        );

        let mut end = view("season", "Season", ViewKind::Timeline);
        end.columns.clear();
        end.date_property = Some("watered".to_owned());
        end.end_date_property = Some("seen".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![end])).contains(
                &"invalid views.season.end_date_property: must name a date property, not a datetime"
                    .to_owned()
            )
        );

        let mut table_end = view("all", "All", ViewKind::Table);
        table_end.end_date_property = Some("watered".to_owned());
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![table_end])).contains(
                &"invalid views.all.end_date_property: belongs to timeline views only".to_owned()
            )
        );

        let mut rule = view("season", "Season", ViewKind::Timeline);
        rule.columns.clear();
        rule.date_property = Some("watered".to_owned());
        rule.rules = vec![Rule {
            when: filter(Vec::new()),
            tone: Tone::Warning,
        }];
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![rule])).contains(
                &"invalid views.season.rules: belongs to table, board, gallery, list and tree views only"
                    .to_owned()
            )
        );
    }

    #[test]
    fn rules_are_capped_and_validated_under_their_rule() {
        let fixture = Fixture::new();
        let mut many = view("all", "All", ViewKind::Table);
        many.rules = (0..=MAX_RULES)
            .map(|_| Rule {
                when: filter(Vec::new()),
                tone: Tone::Accent,
            })
            .collect();
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![many])).contains(&format!(
                "invalid views.all.rules: must hold at most {MAX_RULES} rules"
            ))
        );

        let mut bad = view("all", "All", ViewKind::Table);
        bad.rules = vec![Rule {
            when: filter(vec![condition("ghost", CondOp::IsEmpty, None)]),
            tone: Tone::Danger,
        }];
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![bad])).contains(
                &"invalid views.all.rules.0.when.ghost: is not a property of type plant".to_owned()
            )
        );

        let mut calendar = view("calendar", "Calendar", ViewKind::Calendar);
        calendar.columns.clear();
        calendar.date_property = Some("watered".to_owned());
        calendar.rules = vec![Rule {
            when: filter(Vec::new()),
            tone: Tone::Accent,
        }];
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![calendar])).contains(
                &"invalid views.calendar.rules: belongs to table, board, gallery, list and tree views only"
                    .to_owned()
            )
        );
    }

    #[test]
    fn row_height_and_pinned_belong_to_their_kinds_and_range() {
        let fixture = Fixture::new();
        let mut timeline = view("season", "Season", ViewKind::Timeline);
        timeline.columns.clear();
        timeline.date_property = Some("watered".to_owned());
        timeline.row_height = Some(RowHeight::Compact);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![timeline])).contains(
                &"invalid views.season.row_height: belongs to table and list views only".to_owned()
            )
        );

        let mut list = view("list", "List", ViewKind::List);
        list.pinned = Some(1);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![list]))
                .contains(&"invalid views.list.pinned: belongs to table views only".to_owned())
        );

        let mut too_many = view("all", "All", ViewKind::Table);
        too_many.pinned = Some(MAX_PINNED + 1);
        assert!(
            view_errors(&fixture, &type_with(&fixture, vec![too_many])).contains(&format!(
                "invalid views.all.pinned: must be 0 to {MAX_PINNED}"
            ))
        );
    }

    #[test]
    fn a_layout_names_members_once() {
        let fixture = Fixture::new();
        let mut def = type_with(&fixture, vec![view("all", "All", ViewKind::Table)]);
        def.layout = Some(RecordLayout {
            fields: vec!["room".to_owned(), "room".to_owned(), "ghost".to_owned()],
        });
        let errors = view_errors(&fixture, &def);
        assert!(
            errors.contains(&"invalid layout.fields: names no member: ghost".to_owned()),
            "{errors:?}"
        );
        assert!(
            errors.contains(&"invalid layout.fields: lists room more than once".to_owned()),
            "{errors:?}"
        );
    }

    #[test]
    fn a_preview_names_a_stored_non_relation_property_of_the_target_type() {
        let mut fixture = Fixture::new();
        let mut related = fixture.properties["related"].clone();
        related.preview = Some("count".to_owned());
        assert!(validate_preview(&fixture.schema(), &related).is_empty());

        let mut text = property("room", PropertyFormat::Text);
        text.preview = Some("count".to_owned());
        assert_eq!(
            text_messages(validate_preview(&fixture.schema(), &text)),
            vec!["invalid preview: belongs to relation properties only"]
        );

        let mut no_target = property("related", PropertyFormat::Relation);
        no_target.preview = Some("count".to_owned());
        assert_eq!(
            text_messages(validate_preview(&fixture.schema(), &no_target)),
            vec!["invalid preview: preview needs a relation with a target type"]
        );

        let mut ghost = fixture.properties["related"].clone();
        ghost.preview = Some("ghost".to_owned());
        assert_eq!(
            text_messages(validate_preview(&fixture.schema(), &ghost)),
            vec!["invalid preview: names no property of the target type: ghost"]
        );

        let mut relation = fixture.properties["related"].clone();
        relation.preview = Some("related".to_owned());
        assert_eq!(
            text_messages(validate_preview(&fixture.schema(), &relation)),
            vec!["invalid preview: must not name a relation"]
        );

        let mut computed = property("total", PropertyFormat::Number);
        computed.compute = Some(ComputeDef {
            kind: ComputeKind::Formula,
            expression: Some("1 + 1".to_owned()),
            relation: None,
            property: None,
            aggregate: None,
            filter: None,
        });
        fixture
            .properties
            .insert("total".to_owned(), computed.clone());
        fixture
            .types
            .get_mut("plant")
            .expect("plant")
            .properties
            .push(TypeProperty {
                key: "total".to_owned(),
                required: false,
                featured: false,
                default: None,
            });
        related.preview = Some("total".to_owned());
        assert_eq!(
            text_messages(validate_preview(&fixture.schema(), &related)),
            vec!["invalid preview: must name a stored property"]
        );
    }

    #[test]
    fn a_query_names_existing_types_and_sorts_across_them() {
        let fixture = Fixture::new();
        let valid = QueryDef {
            key: "water".to_owned(),
            name: "Water".to_owned(),
            types: vec!["plant".to_owned()],
            filter: filter(Vec::new()),
            sorts: Vec::new(),
        };
        assert!(validate_query(&fixture.schema(), &valid).is_empty());

        let mut empty = valid.clone();
        empty.types.clear();
        assert!(
            text_messages(validate_query(&fixture.schema(), &empty))
                .contains(&"invalid types: must hold between 1 and 20 types".to_owned())
        );

        let mut ghost = valid.clone();
        ghost.types = vec!["ghost".to_owned()];
        assert!(
            text_messages(validate_query(&fixture.schema(), &ghost))
                .contains(&"invalid types: names no type: ghost".to_owned())
        );

        let mut duplicate = valid.clone();
        duplicate.types = vec!["plant".to_owned(), "plant".to_owned()];
        assert!(
            text_messages(validate_query(&fixture.schema(), &duplicate))
                .contains(&"invalid types: lists plant more than once".to_owned())
        );

        let mut split = valid.clone();
        split.types = vec!["plant".to_owned(), "tree".to_owned()];
        split.filter = filter(vec![condition("room", CondOp::Equal, Some(text("x")))]);
        assert!(
            text_messages(validate_query(&fixture.schema(), &split))
                .contains(&"invalid filter.room: is not a property of type tree".to_owned())
        );

        let mut sorted = valid.clone();
        sorted.sorts = vec![Sort {
            property: "room".to_owned(),
            direction: Direction::Asc,
            empty: EmptyPlacement::End,
        }];
        assert_eq!(
            text_messages(validate_query(&fixture.schema(), &sorted)),
            vec!["invalid sorts: must sort by title or updated_at"]
        );

        let mut named = valid.clone();
        named.name = "x".repeat(MAX_QUERY_NAME_LEN + 1);
        assert!(
            text_messages(validate_query(&fixture.schema(), &named)).contains(&format!(
                "invalid name: must be 1 to {MAX_QUERY_NAME_LEN} characters"
            ))
        );

        let mut keyed = valid;
        keyed.key = "Not A Key".to_owned();
        assert!(
            text_messages(validate_query(&fixture.schema(), &keyed)).contains(
                &"invalid key: must be a lowercase slug starting with a letter".to_owned()
            )
        );
    }

    fn text_messages(errors: Vec<CoreError>) -> Vec<String> {
        errors.iter().map(ToString::to_string).collect()
    }

    fn filter(conditions: Vec<Condition>) -> Filter {
        Filter {
            op: FilterOp::And,
            conditions,
        }
    }

    #[test]
    fn a_valid_filter_passes() {
        let fixture = Fixture::new();
        valid(validate_filter(
            &fixture.schema(),
            plant(&fixture),
            &filter(vec![
                condition(TITLE_KEY, CondOp::Contains, Some(text("fern"))),
                condition("room", CondOp::Equal, Some(text("Kitchen"))),
                condition("status", CondOp::In, Some(list(&["todo"]))),
                condition("count", CondOp::IsEmpty, None),
            ]),
        ));
    }

    #[test]
    fn a_filter_on_an_unknown_or_foreign_property_is_refused() {
        let fixture = Fixture::new();
        assert_eq!(
            problems(validate_filter(
                &fixture.schema(),
                plant(&fixture),
                &filter(vec![
                    condition("ghost", CondOp::Equal, Some(text("x"))),
                    condition("off_type", CondOp::Equal, Some(text("x"))),
                ])
            )),
            vec![
                "invalid ghost: is not a property of type plant",
                "invalid off_type: is not a property of type plant",
            ]
        );
    }

    #[test]
    fn a_condition_needs_the_right_value_shape() {
        let fixture = Fixture::new();
        let errors = validate_filter(
            &fixture.schema(),
            plant(&fixture),
            &filter(vec![
                condition("room", CondOp::In, Some(text("Kitchen"))),
                condition("room", CondOp::Equal, None),
                condition("room", CondOp::IsEmpty, Some(text("x"))),
                condition("room", CondOp::Equal, Some(list(&["a"]))),
            ]),
        )
        .expect_err("all four are invalid");
        assert_eq!(
            errors.iter().map(ToString::to_string).collect::<Vec<_>>(),
            vec![
                "invalid room: expects a list of values",
                "invalid room: expects a value",
                "invalid room: takes no value",
                "invalid room: expects a single text, found a list",
            ]
        );
    }

    #[test]
    fn a_filter_option_must_exist() {
        let fixture = Fixture::new();
        let errors = validate_filter(
            &fixture.schema(),
            plant(&fixture),
            &filter(vec![
                condition("status", CondOp::Equal, Some(text("later"))),
                condition("tags", CondOp::AllIn, Some(list(&["a", "z"]))),
            ]),
        )
        .expect_err("unknown options are invalid");
        assert_eq!(
            errors.iter().map(ToString::to_string).collect::<Vec<_>>(),
            vec![
                "invalid status: unknown option later",
                "invalid tags: unknown option z",
            ]
        );
    }

    #[test]
    fn a_multi_select_filter_accepts_one_option_or_a_list() {
        let fixture = Fixture::new();
        valid(validate_filter(
            &fixture.schema(),
            plant(&fixture),
            &filter(vec![
                condition("tags", CondOp::Contains, Some(text("a"))),
                condition("tags", CondOp::In, Some(list(&["a", "b"]))),
            ]),
        ));
    }

    #[test]
    fn sort_keys_must_be_columns_of_the_type() {
        let fixture = Fixture::new();
        let sort = |property: &str| Sort {
            property: property.to_owned(),
            direction: Direction::Asc,
            empty: EmptyPlacement::End,
        };
        valid(validate_sorts(
            &fixture.schema(),
            plant(&fixture),
            &[sort(TITLE_KEY), sort("count")],
        ));
        assert_eq!(
            problems(validate_sorts(
                &fixture.schema(),
                plant(&fixture),
                &[sort("ghost")]
            )),
            vec!["invalid ghost: is not a property of type plant"]
        );
    }
}
