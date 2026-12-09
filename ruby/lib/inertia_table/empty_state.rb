# frozen_string_literal: true

module InertiaTable
  class EmptyState
    def self.make(title: "No results found", message: nil, icon: "inbox")
      new(title: title, message: message, icon: icon)
    end

    def initialize(title: "No results found", message: nil, icon: "inbox")
      @title = title
      @message = message
      @icon = icon
      @actions = []
      @data_attributes = {}
      @meta = {}
    end

    def title(val)
      @title = val
      self
    end

    def message(val)
      @message = val
      self
    end

    def icon(val)
      @icon = val
      self
    end

    def action(label:, url:, variant: "primary", icon: nil, modal: false, class_name: nil)
      @actions << {
        "label" => label,
        "url" => url,
        "variant" => variant.to_s,
        "icon" => icon,
        "modal" => modal,
        "className" => class_name
      }.compact
      self
    end

    def data_attributes(attrs)
      @data_attributes = attrs.transform_keys(&:to_s).transform_values(&:to_s)
      self
    end

    def meta(hash)
      @meta = hash
      self
    end

    def to_h
      {
        "title" => @title,
        "message" => @message,
        "icon" => @icon,
        "actions" => @actions,
        "dataAttributes" => @data_attributes,
        "meta" => @meta
      }
    end
  end
end
