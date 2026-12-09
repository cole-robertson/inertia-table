# frozen_string_literal: true

require "uri"
require "rack/utils"

module InertiaTable
  # Parses query strings and Rails params hashes per `protocol/url-state.md`.
  class State
    attr_accessor :search, :sort, :filters, :columns, :page, :per_page, :cursor, :view_id

    def initialize(search: "", sort: [], filters: [], columns: [], page: 1, per_page: nil, cursor: nil, view_id: nil)
      @search = search.to_s
      @sort = sort
      @filters = filters
      @columns = columns
      @page = [page.to_i, 1].max
      @per_page = per_page&.to_i
      @cursor = cursor.to_s.empty? ? nil : cursor.to_s
      @view_id = view_id.to_s.empty? ? nil : view_id
    end

    def self.from_query_string(query_string, table_name: "default")
      raw = query_string.to_s.sub(/\A\?/, "")
      nested = Rack::Utils.parse_nested_query(raw)
      from_params(nested, table_name: table_name)
    end

    def self.from_params(params, table_name: "default")
      hash = params.respond_to?(:to_unsafe_h) ? params.to_unsafe_h : params.to_h
      hash = stringify_deep(hash)

      is_default = table_name.nil? || table_name.to_s.empty? || table_name.to_s == "default"
      scope = is_default ? hash : (hash[table_name.to_s].is_a?(Hash) ? hash[table_name.to_s] : {})

      search = scope["search"].to_s
      sort = parse_sort(scope["sort"].to_s)
      columns = scope["columns"].to_s.split(",").map(&:strip).reject(&:empty?)
      page = [scope["page"].to_i, 1].max
      per_page_raw = scope["perPage"] || scope["per_page"]
      per_page = per_page_raw && per_page_raw.to_i >= 1 ? per_page_raw.to_i : nil
      cursor = scope["cursor"].to_s.empty? ? nil : scope["cursor"].to_s
      view_id = scope["view"].to_s.empty? ? nil : scope["view"]

      filters = []
      if scope["filters"].is_a?(Hash)
        scope["filters"].each do |attr, entry|
          next unless entry.is_a?(Hash)

          clause = (entry["clause"] || Clause::EQUALS).to_s
          val = entry.key?("value") ? entry["value"] : nil
          val = val.values if val.is_a?(Hash)
          filters << { "attribute" => attr.to_s, "clause" => clause, "value" => val }
        end
      end

      new(
        search: search,
        sort: sort,
        filters: filters,
        columns: columns,
        page: page,
        per_page: per_page,
        cursor: cursor,
        view_id: view_id
      )
    end

    def self.parse_sort(raw)
      raw.to_s.split(",").map(&:strip).reject(&:empty?).filter_map do |part|
        if part.start_with?("-")
          attr = part[1..]
          { "attribute" => attr, "direction" => "desc" } unless attr.empty?
        else
          { "attribute" => part, "direction" => "asc" }
        end
      end
    end

    def to_h
      {
        "search" => @search,
        "sort" => @sort,
        "filters" => @filters,
        "columns" => @columns,
        "page" => @page,
        "perPage" => @per_page,
        "cursor" => @cursor,
        "viewId" => @view_id
      }
    end

    def self.stringify_deep(obj)
      case obj
      when Hash
        obj.each_with_object({}) { |(k, v), acc| acc[k.to_s] = stringify_deep(v) }
      when Array
        obj.map { |v| stringify_deep(v) }
      else
        obj
      end
    end
  end
end
