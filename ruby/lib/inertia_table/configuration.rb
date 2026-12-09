# frozen_string_literal: true

module InertiaTable
  class Configuration
    attr_accessor :per_page_options,
                  :default_per_page,
                  :pagination_type,
                  :sticky_header,
                  :reorderable_columns,
                  :resizable_columns,
                  :default_reload_props,
                  :default_as_dropdown,
                  :default_stickable,
                  :default_scope_user,
                  :scroll_position_after_page_change,
                  :route_prefix,
                  :token_ttl,
                  :secret_key,
                  :user_resolver,
                  :views_store

    def initialize
      @per_page_options = [15, 30, 50, 100]
      @default_per_page = 15
      @pagination_type = :full
      @sticky_header = false
      @reorderable_columns = false
      @resizable_columns = false
      @default_reload_props = []
      @default_as_dropdown = :auto
      @default_stickable = false
      @default_scope_user = true
      @scroll_position_after_page_change = :top_of_table
      @route_prefix = "/_inertia_table"
      @token_ttl = 3600
      @secret_key = nil
      @user_resolver = nil
      @views_store = nil
    end

    def resolved_secret_key
      return @secret_key if @secret_key && !@secret_key.empty?

      if defined?(Rails) && Rails.application&.secret_key_base
        Rails.application.secret_key_base
      else
        ENV.fetch("INERTIA_TABLE_SECRET", "inertia-table-development-secret")
      end
    end
  end
end
