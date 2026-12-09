pub const EQUALS: &str = "equals";
pub const NOT_EQUALS: &str = "not_equals";
pub const CONTAINS: &str = "contains";
pub const NOT_CONTAINS: &str = "not_contains";
pub const STARTS_WITH: &str = "starts_with";
pub const ENDS_WITH: &str = "ends_with";
pub const GREATER_THAN: &str = "greater_than";
pub const GREATER_THAN_OR_EQUAL: &str = "greater_than_or_equal";
pub const LESS_THAN: &str = "less_than";
pub const LESS_THAN_OR_EQUAL: &str = "less_than_or_equal";
pub const BETWEEN: &str = "between";
pub const IN: &str = "in";
pub const NOT_IN: &str = "not_in";
pub const IS_SET: &str = "is_set";
pub const IS_NOT_SET: &str = "is_not_set";
pub const BEFORE: &str = "before";
pub const AFTER: &str = "after";
pub const ON_OR_BEFORE: &str = "on_or_before";
pub const ON_OR_AFTER: &str = "on_or_after";

pub const ALL: &[&str] = &[
    EQUALS,
    NOT_EQUALS,
    CONTAINS,
    NOT_CONTAINS,
    STARTS_WITH,
    ENDS_WITH,
    GREATER_THAN,
    GREATER_THAN_OR_EQUAL,
    LESS_THAN,
    LESS_THAN_OR_EQUAL,
    BETWEEN,
    IN,
    NOT_IN,
    IS_SET,
    IS_NOT_SET,
    BEFORE,
    AFTER,
    ON_OR_BEFORE,
    ON_OR_AFTER,
];

pub fn text_defaults() -> Vec<String> {
    [CONTAINS, NOT_CONTAINS, EQUALS, NOT_EQUALS, STARTS_WITH, ENDS_WITH]
        .into_iter()
        .map(str::to_owned)
        .collect()
}

pub fn numeric_defaults() -> Vec<String> {
    [
        EQUALS,
        NOT_EQUALS,
        GREATER_THAN,
        GREATER_THAN_OR_EQUAL,
        LESS_THAN,
        LESS_THAN_OR_EQUAL,
        BETWEEN,
    ]
    .into_iter()
    .map(str::to_owned)
    .collect()
}

pub fn set_defaults() -> Vec<String> {
    [IN, NOT_IN].into_iter().map(str::to_owned).collect()
}

pub fn date_defaults() -> Vec<String> {
    [EQUALS, BEFORE, AFTER, ON_OR_BEFORE, ON_OR_AFTER, BETWEEN]
        .into_iter()
        .map(str::to_owned)
        .collect()
}

pub fn boolean_defaults() -> Vec<String> {
    vec![EQUALS.to_owned()]
}

pub fn is_valid(clause: &str) -> bool {
    ALL.contains(&clause)
}
