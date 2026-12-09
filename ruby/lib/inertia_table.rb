# frozen_string_literal: true

require_relative "inertia_table/version"
require_relative "inertia_table/configuration"
require_relative "inertia_table/clause"
require_relative "inertia_table/url"
require_relative "inertia_table/image"
require_relative "inertia_table/empty_state"
require_relative "inertia_table/signer"
require_relative "inertia_table/search_syntax"
require_relative "inertia_table/state"
require_relative "inertia_table/columns/base"
require_relative "inertia_table/filters/base"
require_relative "inertia_table/action"
require_relative "inertia_table/export"
require_relative "inertia_table/views"
require_relative "inertia_table/query_builder"
require_relative "inertia_table/table"
require_relative "inertia_table/endpoints"
require_relative "inertia_table/railtie" if defined?(Rails::Railtie)

module InertiaTable
  class << self
    def configuration
      @configuration ||= Configuration.new
    end

    def configure
      yield(configuration)
    end

    def reset_configuration!
      @configuration = Configuration.new
    end
  end
end
