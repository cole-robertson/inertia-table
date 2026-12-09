# frozen_string_literal: true

require "active_support/inflector"

module InertiaTable
  module Filters
    class Base
      attr_reader :attribute, :label, :clauses_list, :default_clause_val, :nullable_flag,
                  :options_source, :lazy_options_flag, :multiple_flag, :include_time_flag,
                  :presets_list, :timezone_val, :search_key_val, :custom_query_proc, :meta_hash

      def self.filter_type
        name.split("::").last.sub(/Filter\z/, "").underscore.tr("_", "-")
      end

      def self.make(attribute, label = nil, clauses: nil, nullable: false, search_key: nil)
        new(attribute, label, clauses: clauses, nullable: nullable, search_key: search_key)
      end

      def initialize(attribute, label = nil, clauses: nil, nullable: false, search_key: nil)
        @attribute = attribute.to_s
        @label = label.nil? ? @attribute.split(".").last.tr("_", " ").titleize : label.to_s
        @clauses_list = (clauses || default_clauses).map(&:to_s)
        @default_clause_val = @clauses_list.first || Clause::EQUALS
        @nullable_flag = nullable
        add_nullable_clauses if nullable
        @options_source = nil
        @lazy_options_flag = false
        @multiple_flag = false
        @include_time_flag = false
        @presets_list = []
        @timezone_val = nil
        @search_key_val = search_key&.to_s
        @custom_query_proc = nil
        @meta_hash = {}
      end

      def type = self.class.filter_type
      def default_clauses = [Clause::EQUALS]

      def clauses(list)
        @clauses_list = list.map(&:to_s)
        @default_clause_val = @clauses_list.first
        add_nullable_clauses if @nullable_flag
        self
      end

      def nullable(flag = true)
        @nullable_flag = flag
        add_nullable_clauses if flag
        self
      end

      def search_key(key)
        @search_key_val = key.to_s
        self
      end

      def query(&block)
        @custom_query_proc = block
        self
      end

      def meta(hash)
        @meta_hash = @meta_hash.merge(hash)
        self
      end

      def resolved_options
        return nil if @lazy_options_flag || @options_source.nil?

        normalize_options(@options_source.respond_to?(:call) ? @options_source.call : @options_source)
      end

      def load_lazy_options
        return [] if @options_source.nil?

        normalize_options(@options_source.respond_to?(:call) ? @options_source.call : @options_source) || []
      end

      def to_h
        {
          "attribute" => @attribute,
          "label" => @label,
          "type" => type,
          "clauses" => @clauses_list,
          "defaultClause" => @default_clause_val,
          "nullable" => @nullable_flag,
          "options" => @lazy_options_flag ? [] : resolved_options,
          "lazyOptions" => @lazy_options_flag,
          "multiple" => @multiple_flag,
          "includeTime" => @include_time_flag,
          "presets" => @presets_list,
          "timezone" => @timezone_val,
          "searchKey" => @search_key_val,
          "meta" => @meta_hash
        }
      end

      private

      def add_nullable_clauses
        @clauses_list |= [Clause::IS_SET, Clause::IS_NOT_SET]
      end

      def normalize_options(src)
        return nil if src.nil?

        case src
        when Hash
          src.map { |k, v| { "value" => k.to_s, "label" => v.to_s } }
        when Array
          src.map do |item|
            if item.is_a?(Hash)
              { "value" => (item[:value] || item["value"]).to_s, "label" => (item[:label] || item["label"]).to_s }
            else
              { "value" => item.to_s, "label" => item.to_s.titleize }
            end
          end
        end
      end
    end

    class TextFilter < Base
      def default_clauses = Clause::TEXT_DEFAULTS
    end

    class NumericFilter < Base
      def default_clauses = Clause::NUMERIC_DEFAULTS
    end

    class SetFilter < Base
      def self.make(attribute, label = nil, options: nil, multiple: true, lazy: false, **kw)
        instance = super(attribute, label, **kw)
        instance.options(options, lazy: lazy) if options
        instance.multiple(multiple)
        instance
      end

      def default_clauses = Clause::SET_DEFAULTS

      def options(src = nil, lazy: false, &block)
        @options_source = block || src
        @lazy_options_flag = lazy
        self
      end

      def lazy(flag = true)
        @lazy_options_flag = flag
        self
      end

      def multiple(flag = true)
        @multiple_flag = flag
        self
      end
    end

    class DateFilter < Base
      def default_clauses = Clause::DATE_DEFAULTS

      def include_time(flag = true)
        @include_time_flag = flag
        self
      end

      def timezone(tz)
        @timezone_val = tz.to_s
        self
      end

      def preset(key:, label:, clause:, value:)
        @presets_list << {
          "key" => key.to_s,
          "label" => label.to_s,
          "clause" => clause.to_s,
          "value" => value
        }
        self
      end
    end

    class BooleanFilter < Base
      def default_clauses = Clause::BOOLEAN_DEFAULTS
    end
  end
end
