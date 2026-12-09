# frozen_string_literal: true

module InertiaTable
  module Clause
    EQUALS = "equals"
    NOT_EQUALS = "not_equals"
    CONTAINS = "contains"
    NOT_CONTAINS = "not_contains"
    STARTS_WITH = "starts_with"
    ENDS_WITH = "ends_with"
    GREATER_THAN = "greater_than"
    GREATER_THAN_OR_EQUAL = "greater_than_or_equal"
    LESS_THAN = "less_than"
    LESS_THAN_OR_EQUAL = "less_than_or_equal"
    BETWEEN = "between"
    IN = "in"
    NOT_IN = "not_in"
    IS_SET = "is_set"
    IS_NOT_SET = "is_not_set"
    BEFORE = "before"
    AFTER = "after"
    ON_OR_BEFORE = "on_or_before"
    ON_OR_AFTER = "on_or_after"

    ALL = [
      EQUALS, NOT_EQUALS, CONTAINS, NOT_CONTAINS, STARTS_WITH, ENDS_WITH,
      GREATER_THAN, GREATER_THAN_OR_EQUAL, LESS_THAN, LESS_THAN_OR_EQUAL,
      BETWEEN, IN, NOT_IN, IS_SET, IS_NOT_SET,
      BEFORE, AFTER, ON_OR_BEFORE, ON_OR_AFTER
    ].freeze

    TEXT_DEFAULTS = [CONTAINS, NOT_CONTAINS, EQUALS, NOT_EQUALS, STARTS_WITH, ENDS_WITH].freeze
    NUMERIC_DEFAULTS = [EQUALS, NOT_EQUALS, GREATER_THAN, GREATER_THAN_OR_EQUAL, LESS_THAN, LESS_THAN_OR_EQUAL, BETWEEN].freeze
    SET_DEFAULTS = [IN, NOT_IN].freeze
    DATE_DEFAULTS = [EQUALS, BEFORE, AFTER, ON_OR_BEFORE, ON_OR_AFTER, BETWEEN].freeze
    BOOLEAN_DEFAULTS = [EQUALS].freeze

    def self.valid?(clause)
      ALL.include?(clause.to_s)
    end
  end
end
