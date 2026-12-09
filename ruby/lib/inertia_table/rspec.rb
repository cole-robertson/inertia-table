# frozen_string_literal: true

module InertiaTable
  module RSpecHelpers
    def inertia_table_rows(prop)
      prop.dig("results", "data") || []
    end

    def inertia_table_total(prop)
      prop.dig("results", "total")
    end

    def inertia_table_aggregate(prop, attribute)
      prop.dig("aggregates", attribute.to_s)
    end
  end
end

if defined?(RSpec)
  RSpec.configure do |config|
    config.include InertiaTable::RSpecHelpers
  end
end
