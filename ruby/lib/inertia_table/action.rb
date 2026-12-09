# frozen_string_literal: true

require "active_support/inflector"

module InertiaTable
  class Action
    attr_reader :key, :label, :action_type, :row_action_flag, :bulk_action_flag,
                :variant_val, :as_button_flag, :icon_name, :tooltip_text, :confirm_config,
                :fields_list, :http_method, :prefetch_flag, :download_flag, :modal_config,
                :refresh_flag, :chunk_size_val, :url_proc, :handle_proc, :before_proc,
                :after_proc, :authorize_proc, :hidden_proc, :disabled_proc, :label_proc,
                :confirm_proc, :data_attributes_hash, :meta_hash

    def self.make(label, url = nil, key: nil, handle: nil, before: nil, after: nil, chunk_size: 1000)
      new(label, url, key: key, handle: handle, before: before, after: after, chunk_size: chunk_size)
    end

    def initialize(label, url = nil, key: nil, handle: nil, before: nil, after: nil, chunk_size: 1000)
      @label = label.to_s
      @key = (key || @label.parameterize(separator: "_")).to_s
      @url_proc = url
      @handle_proc = handle
      @before_proc = before
      @after_proc = after
      @action_type = url ? "link" : "action"
      @row_action_flag = true
      @bulk_action_flag = false
      @variant_val = "default"
      @as_button_flag = false
      @icon_name = nil
      @tooltip_text = nil
      @confirm_config = nil
      @confirm_proc = nil
      @fields_list = []
      @http_method = "post"
      @prefetch_flag = false
      @download_flag = false
      @modal_config = false
      @refresh_flag = true
      @chunk_size_val = chunk_size
      @authorize_proc = nil
      @hidden_proc = nil
      @disabled_proc = nil
      @label_proc = nil
      @data_attributes_hash = {}
      @meta_hash = {}
    end

    def as_bulk_action(flag = true)
      @bulk_action_flag = flag
      self
    end

    def only_as_bulk_action
      @row_action_flag = false
      @bulk_action_flag = true
      self
    end

    def frontend_only
      @action_type = "frontend"
      self
    end

    def variant(val)
      @variant_val = val.to_s
      self
    end

    def as_button(flag = true)
      @as_button_flag = flag
      self
    end

    def as_primary_button = variant("primary").as_button(true)
    def as_danger_button = variant("danger").as_button(true)
    def as_secondary_button = variant("secondary").as_button(true)

    def icon(name)
      @icon_name = name.to_s
      self
    end

    def tooltip(text)
      @tooltip_text = text.to_s
      self
    end

    def method(verb)
      @http_method = verb.to_s.downcase
      self
    end

    def prefetch(flag = true)
      @prefetch_flag = flag
      self
    end

    def download(flag = true)
      @download_flag = flag
      self
    end

    def modal(opts = true)
      @modal_config = opts
      self
    end

    def refresh(flag = true)
      @refresh_flag = flag
      self
    end

    def confirm(title: nil, message: nil, confirm_button: nil, cancel_button: nil, &block)
      if block
        @confirm_proc = block
      else
        @confirm_config = {
          "title" => title || @label,
          "message" => message || "Are you sure?",
          "confirmButton" => confirm_button || @label,
          "cancelButton" => cancel_button || "Cancel"
        }
      end
      self
    end

    def field(name:, label:, type: "text", required: false, placeholder: nil, options: nil, default_value: nil)
      normalized_opts = case options
                        when Hash then options.map { |k, v| { "value" => k.to_s, "label" => v.to_s } }
                        when Array then options.map { |v| v.is_a?(Hash) ? v.transform_keys(&:to_s) : { "value" => v.to_s, "label" => v.to_s } }
                        end
      @fields_list << {
        "name" => name.to_s,
        "label" => label.to_s,
        "type" => type.to_s,
        "required" => required,
        "placeholder" => placeholder,
        "options" => normalized_opts,
        "defaultValue" => default_value
      }
      self
    end

    def authorize(&block)
      @authorize_proc = block
      self
    end

    def hidden(&block)
      @hidden_proc = block
      self
    end

    def disabled(&block)
      @disabled_proc = block
      self
    end

    def label_for(&block)
      @label_proc = block
      self
    end

    def data_attributes(attrs)
      @data_attributes_hash = attrs.transform_keys(&:to_s).transform_values(&:to_s)
      self
    end

    def meta(hash)
      @meta_hash = @meta_hash.merge(hash)
      self
    end

    def authorized_for?(record, user: nil)
      return true unless @authorize_proc

      @authorize_proc.arity == 1 ? @authorize_proc.call(record) : @authorize_proc.call(record, user)
    end

    def resolve_row_override(record, user: nil)
      override = {}
      unless authorized_for?(record, user: user)
        return { "hidden" => true }
      end

      override["hidden"] = true if @hidden_proc&.call(record)
      override["disabled"] = true if @disabled_proc&.call(record)
      override["label"] = @label_proc.call(record).to_s if @label_proc

      if @url_proc
        url_obj = Url.new
        url_obj.prefetch(@prefetch_flag).download(@download_flag).modal(@modal_config)
        res = @url_proc.arity == 1 ? @url_proc.call(record) : @url_proc.call(record, url_obj)
        if res.is_a?(Url)
          override["url"] = res.to_h
        elsif res
          url_obj.to(res.to_s)
          override["url"] = url_obj.to_h
        end
      end

      if @confirm_proc
        c = @confirm_proc.call(record)
        override["confirm"] = c.transform_keys { |k| k.to_s.camelize(:lower) } if c.is_a?(Hash)
      end

      override.empty? ? nil : override
    end

    def to_h
      {
        "key" => @key,
        "label" => @label,
        "type" => @action_type,
        "asRowAction" => @row_action_flag,
        "asBulkAction" => @bulk_action_flag,
        "variant" => @variant_val,
        "asButton" => @as_button_flag,
        "icon" => @icon_name,
        "tooltip" => @tooltip_text,
        "confirm" => @confirm_config,
        "fields" => @fields_list,
        "method" => @http_method,
        "prefetch" => @prefetch_flag,
        "download" => @download_flag,
        "modal" => @modal_config,
        "refresh" => @refresh_flag,
        "dataAttributes" => @data_attributes_hash,
        "meta" => @meta_hash
      }
    end
  end
end
