# frozen_string_literal: true

require "active_support/inflector"

module InertiaTable
  module Columns
    class Base
      attr_reader :attribute, :header, :sortable_flag, :searchable_flag, :toggleable_flag,
                  :visible_flag, :alignment_val, :wrap_flag, :truncate_flag, :tooltip_text,
                  :header_class_val, :cell_class_val, :stickable_flag, :sticky_flag,
                  :resizable_flag, :min_width_val, :max_width_val, :reorderable_flag,
                  :as_dropdown_val, :editable_config, :aggregate_config, :badge_variants_map,
                  :meta_hash, :value_mapper, :sort_map, :sort_query_proc, :search_map,
                  :image_proc, :url_proc, :edit_rules, :edit_validator, :edit_authorizer,
                  :edit_saver, :after_edit_proc, :exclude_export_flag, :export_only_flag,
                  :export_formatter

      def self.column_type
        name.split("::").last.sub(/Column\z/, "").underscore.tr("_", "-")
      end

      def self.make(
        attribute,
        header = nil,
        sortable: false,
        searchable: false,
        toggleable: true,
        visible: true,
        alignment: nil,
        wrap: false,
        truncate: false,
        stickable: nil,
        sticky: false,
        resizable: true,
        reorderable: true
      )
        new(
          attribute,
          header,
          sortable: sortable,
          searchable: searchable,
          toggleable: toggleable,
          visible: visible,
          alignment: alignment,
          wrap: wrap,
          truncate: truncate,
          stickable: stickable,
          sticky: sticky,
          resizable: resizable,
          reorderable: reorderable
        )
      end

      def initialize(
        attribute,
        header = nil,
        sortable: false,
        searchable: false,
        toggleable: true,
        visible: true,
        alignment: nil,
        wrap: false,
        truncate: false,
        stickable: nil,
        sticky: false,
        resizable: true,
        reorderable: true
      )
        @attribute = attribute.to_s
        @header = header.nil? ? @attribute.split(".").last.tr("_", " ").titleize : header.to_s
        @sortable_flag = sortable
        @searchable_flag = searchable
        @toggleable_flag = toggleable
        @visible_flag = visible
        @alignment_val = (alignment || default_alignment).to_s
        @wrap_flag = wrap
        @truncate_flag = truncate
        @tooltip_text = nil
        @header_class_val = nil
        @cell_class_val = nil
        @stickable_flag = stickable.nil? ? InertiaTable.configuration.default_stickable : stickable
        @sticky_flag = sticky
        @stickable_flag = true if sticky
        @resizable_flag = resizable
        @min_width_val = nil
        @max_width_val = nil
        @reorderable_flag = reorderable
        @as_dropdown_val = nil
        @editable_config = nil
        @aggregate_config = nil
        @badge_variants_map = nil
        @meta_hash = {}
        @value_mapper = nil
        @sort_map = nil
        @sort_query_proc = nil
        @search_map = nil
        @image_proc = nil
        @url_proc = nil
        @edit_rules = {}
        @edit_validator = nil
        @edit_authorizer = nil
        @edit_saver = nil
        @after_edit_proc = nil
        @exclude_export_flag = false
        @export_only_flag = false
        @export_formatter = nil
      end

      def type
        self.class.column_type
      end

      def default_alignment
        "left"
      end

      def default_editor_type
        "text"
      end

      # Fluent modifiers
      def sortable(flag = true)
        @sortable_flag = flag
        self
      end

      def not_sortable
        sortable(false)
      end

      def searchable(flag = true)
        @searchable_flag = flag
        self
      end

      def not_searchable
        searchable(false)
      end

      def toggleable(flag = true)
        @toggleable_flag = flag
        self
      end

      def not_toggleable
        toggleable(false)
      end

      def visible(flag = true)
        @visible_flag = flag
        self
      end

      def hidden
        visible(false)
      end

      def alignment(val)
        @alignment_val = val.to_s
        self
      end

      def wrap(flag = true)
        @wrap_flag = flag
        self
      end

      def truncate(flag = true)
        @truncate_flag = flag
        self
      end

      def tooltip(text)
        @tooltip_text = text
        self
      end

      def header_class(klass)
        @header_class_val = klass
        self
      end

      def cell_class(klass)
        @cell_class_val = klass
        self
      end

      def stickable(flag = true)
        @stickable_flag = flag
        self
      end

      def sticky(flag = true)
        @sticky_flag = flag
        @stickable_flag = true if flag
        self
      end

      def resizable(flag = true, min_width: nil, max_width: nil)
        @resizable_flag = flag
        @min_width_val = min_width if min_width
        @max_width_val = max_width if max_width
        self
      end

      def min_width(px)
        @min_width_val = px
        self
      end

      def max_width(px)
        @max_width_val = px
        self
      end

      def reorderable(flag = true)
        @reorderable_flag = flag
        self
      end

      def map_as(mapping = nil, &block)
        @value_mapper = block || mapping
        self
      end

      def sort_using_map(custom_map = nil)
        @sort_map = custom_map || (@value_mapper.is_a?(Hash) ? @value_mapper : nil)
        self
      end

      def sort_using_priority(ordered_values)
        @sort_map = ordered_values.each_with_index.each_with_object({}) { |(v, i), acc| acc[v.to_s] = i }
        self
      end

      def sort_query(&block)
        @sort_query_proc = block
        self
      end

      def search_using_map(custom_map = nil)
        @search_map = custom_map || (@value_mapper.is_a?(Hash) ? @value_mapper : nil)
        self
      end

      def image(&block)
        @image_proc = block
        self
      end

      def url(&block)
        @url_proc = block
        self
      end

      def aggregate(type, scope: :filtered, format: nil)
        @aggregate_config = { type: type.to_s, scope: scope.to_s, format: format }
        self
      end

      # Inline editing
      def editable(editor: nil, options: nil, multiple: false, required: false, placeholder: nil, step: nil, min: nil, max: nil)
        @editable_config = {
          "editor" => (editor || default_editor_type).to_s,
          "options" => normalize_options(options),
          "multiple" => multiple,
          "required" => required,
          "placeholder" => placeholder,
          "step" => step,
          "min" => min,
          "max" => max
        }
        self
      end

      def editable_as_text(**kw) = editable(editor: "text", **kw)
      def editable_as_textarea(**kw) = editable(editor: "textarea", **kw)
      def editable_as_number(**kw) = editable(editor: "number", **kw)
      def editable_as_date(**kw) = editable(editor: "date", **kw)
      def editable_as_datetime(**kw) = editable(editor: "datetime", **kw)
      def editable_as_time(**kw) = editable(editor: "time", **kw)
      def editable_as_checkbox(**kw) = editable(editor: "checkbox", **kw)
      def editable_as_toggle(**kw) = editable(editor: "toggle", **kw)
      def editable_as_dropdown(options, **kw) = editable(editor: "dropdown", options: options, **kw)
      def editable_as_multiselect(options, **kw) = editable(editor: "multiselect", options: options, multiple: true, **kw)

      def rules(hash = {}, &block)
        @edit_rules = hash
        @edit_validator = block if block
        if @editable_config && hash[:required]
          @editable_config["required"] = true
        end
        self
      end

      def authorize_edit(&block)
        @edit_authorizer = block
        self
      end

      def save_with(&block)
        @edit_saver = block
        self
      end

      def after_edit(&block)
        @after_edit_proc = block
        self
      end

      def exclude_from_export(flag = true)
        @exclude_export_flag = flag
        self
      end

      def export_only(flag = true)
        @export_only_flag = flag
        @visible_flag = false if flag
        @toggleable_flag = false if flag
        self
      end

      def export_format(&block)
        @export_formatter = block
        self
      end

      def meta(hash)
        @meta_hash = @meta_hash.merge(hash)
        self
      end

      def format_value(raw_value, record)
        case @value_mapper
        when Proc
          @value_mapper.arity == 1 ? @value_mapper.call(raw_value) : @value_mapper.call(raw_value, record)
        when Hash
          @value_mapper.fetch(raw_value, @value_mapper.fetch(raw_value.to_s, raw_value))
        else
          default_format(raw_value)
        end
      end

      def default_format(raw_value)
        raw_value
      end

      def to_h
        {
          "attribute" => @attribute,
          "header" => @header,
          "type" => type,
          "sortable" => @sortable_flag,
          "searchable" => @searchable_flag,
          "toggleable" => @toggleable_flag,
          "visible" => @visible_flag,
          "hidden" => !@visible_flag,
          "alignment" => @alignment_val,
          "wrap" => @wrap_flag,
          "truncate" => @truncate_flag,
          "tooltip" => @tooltip_text,
          "headerClass" => @header_class_val,
          "cellClass" => @cell_class_val,
          "stickable" => @stickable_flag,
          "sticky" => @sticky_flag,
          "resizable" => @resizable_flag,
          "minWidth" => @min_width_val,
          "maxWidth" => @max_width_val,
          "reorderable" => @reorderable_flag,
          "asDropdown" => @as_dropdown_val,
          "editable" => @editable_config,
          "aggregate" => @aggregate_config ? { "type" => @aggregate_config[:type], "scope" => @aggregate_config[:scope] } : nil,
          "badgeVariants" => @badge_variants_map,
          "meta" => @meta_hash
        }
      end

      private

      def normalize_options(options)
        return nil if options.nil?

        case options
        when Hash
          options.map { |k, v| { "value" => k.to_s, "label" => v.to_s } }
        when Array
          options.map do |item|
            if item.is_a?(Hash)
              { "value" => (item[:value] || item["value"]).to_s, "label" => (item[:label] || item["label"]).to_s }
            else
              { "value" => item.to_s, "label" => item.to_s }
            end
          end
        end
      end
    end

    class TextColumn < Base; end

    class NumericColumn < Base
      def default_alignment = "right"
      def default_editor_type = "number"
    end

    class DateColumn < Base
      def default_editor_type = "date"

      def format(fmt)
        @date_format = fmt
        self
      end

      def default_format(raw_value)
        return nil if raw_value.nil?

        fmt = @date_format || "%Y-%m-%d"
        raw_value.respond_to?(:strftime) ? raw_value.strftime(fmt) : raw_value.to_s
      end
    end

    class DateTimeColumn < DateColumn
      def self.column_type = "datetime"
      def default_editor_type = "datetime"

      def default_format(raw_value)
        return nil if raw_value.nil?

        fmt = @date_format || "%Y-%m-%d %H:%M"
        raw_value.respond_to?(:strftime) ? raw_value.strftime(fmt) : raw_value.to_s
      end
    end

    class BooleanColumn < Base
      def default_editor_type = "checkbox"
    end

    class BadgeColumn < Base
      def variants(map)
        @badge_variants_map = map.each_with_object({}) do |(k, v), acc|
          acc[k.to_s] = if v.is_a?(Hash)
                          {
                            "variant" => (v[:variant] || v["variant"] || "default").to_s,
                            "label" => v[:label] || v["label"],
                            "icon" => v[:icon] || v["icon"]
                          }.compact
                        else
                          { "variant" => v.to_s }
                        end
        end
        self
      end
    end

    class ImageColumn < Base
      def initialize(attribute, header = nil, **kw)
        super(attribute, header, **kw.merge(sortable: false, searchable: false))
      end
    end

    class ActionColumn < Base
      def self.make(header = "", as_dropdown: nil)
        new(header, as_dropdown: as_dropdown)
      end

      def initialize(header = "", as_dropdown: nil)
        super(
          "actions",
          header,
          sortable: false,
          searchable: false,
          toggleable: false,
          visible: true,
          alignment: "right",
          resizable: false,
          reorderable: false
        )
        @as_dropdown_val = as_dropdown.nil? ? InertiaTable.configuration.default_as_dropdown : as_dropdown
        @as_dropdown_val = @as_dropdown_val.to_s if @as_dropdown_val.is_a?(Symbol)
        @exclude_export_flag = true
      end

      def as_dropdown(val = true)
        @as_dropdown_val = val.is_a?(Symbol) ? val.to_s : val
        self
      end
    end
  end
end
