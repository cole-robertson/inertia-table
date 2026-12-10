# frozen_string_literal: true

require_relative "lib/inertia_table/version"

Gem::Specification.new do |spec|
  spec.name = "inertia_table"
  spec.version = InertiaTable::VERSION
  spec.authors = ["Cole Robertson"]
  spec.email = ["cole@colerobertson.dev"]

  spec.summary = "Open-source full-featured data table backend for Inertia Rails"
  spec.description = <<~DESC.strip
    Server-driven data tables for Rails and Inertia.js (pairs with inertia-table-react).
    Includes ActiveRecord query builder, relationship sorting/filtering, power search syntax,
    multi-column sorting, inline editing, row & bulk actions with forms, expandable rows,
    footer aggregates, CSV/XLSX/PDF exports with formula-injection protection, saved views,
    cursor/simple/full pagination, and signed user-scoped endpoints.
  DESC
  spec.homepage = "https://github.com/cole-robertson/inertia-table"
  spec.license = "MIT"
  spec.required_ruby_version = ">= 3.1"

  spec.metadata["source_code_uri"] = spec.homepage
  spec.metadata["bug_tracker_uri"] = "#{spec.homepage}/issues"

  spec.files = Dir.glob("{lib}/**/*") + %w[README.md LICENSE]
  spec.require_paths = ["lib"]

  spec.add_dependency "activerecord", ">= 7.1", "< 9.0"
  spec.add_dependency "activesupport", ">= 7.1", "< 9.0"
  spec.add_dependency "csv"
  spec.add_dependency "railties", ">= 7.1", "< 9.0"

  spec.add_development_dependency "rake", "~> 13.0"
  spec.add_development_dependency "rspec", "~> 3.13"
  spec.add_development_dependency "sqlite3", ">= 1.7"
end
