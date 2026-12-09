# frozen_string_literal: true

require "rails/generators"
require "rails/generators/named_base"

module InertiaTable
  module Generators
    class TableGenerator < Rails::Generators::NamedBase
      desc "Generates an InertiaTable::Table subclass introspected from an ActiveRecord model"

      class_option :model, type: :string, desc: "ActiveRecord model class name (defaults to singularized table name)"

      def create_table_file
        model_name = options[:model] || class_name.singularize
        model_klass = model_name.safe_constantize
        cols = introspect_columns(model_klass)

        content = <<~RUBY
          # frozen_string_literal: true

          class #{class_name}Table < InertiaTable::Table
            def resource
              #{model_name}.all
            end

            def default_sort
              "id"
            end

            def columns
              [
          #{cols[:columns].map { |line| "      #{line}" }.join(",\n")}
              ]
            end

            def filters
              [
          #{cols[:filters].map { |line| "      #{line}" }.join(",\n")}
              ]
            end
          end
        RUBY

        create_file "app/tables/#{file_path}_table.rb", content
      end

      private

      def introspect_columns(model_klass)
        unless model_klass && model_klass.respond_to?(:columns) && model_klass.table_exists?
          return {
            columns: ['InertiaTable::Columns::TextColumn.make(:id, "ID", sortable: true, toggleable: false)'],
            filters: ["InertiaTable::Filters::TextFilter.make(:id)"]
          }
        end

        columns = []
        filters = []
        model_klass.columns.each do |col|
          next if %w[password_digest encrypted_password].include?(col.name)

          case col.type
          when :integer, :float, :decimal
            columns << "InertiaTable::Columns::NumericColumn.make(:#{col.name}, sortable: true)"
            filters << "InertiaTable::Filters::NumericFilter.make(:#{col.name})"
          when :boolean
            columns << "InertiaTable::Columns::BooleanColumn.make(:#{col.name}, sortable: true)"
            filters << "InertiaTable::Filters::BooleanFilter.make(:#{col.name})"
          when :date
            columns << "InertiaTable::Columns::DateColumn.make(:#{col.name}, sortable: true)"
            filters << "InertiaTable::Filters::DateFilter.make(:#{col.name})"
          when :datetime, :timestamp
            columns << "InertiaTable::Columns::DateTimeColumn.make(:#{col.name}, sortable: true)"
            filters << "InertiaTable::Filters::DateFilter.make(:#{col.name}).include_time"
          else
            columns << "InertiaTable::Columns::TextColumn.make(:#{col.name}, sortable: true, searchable: true)"
            filters << "InertiaTable::Filters::TextFilter.make(:#{col.name})"
          end
        end

        { columns: columns, filters: filters }
      end
    end
  end
end
