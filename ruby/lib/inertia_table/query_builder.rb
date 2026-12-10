# frozen_string_literal: true

require "base64"
require "json"
require "active_record"

module InertiaTable
  # Executes search, search syntax, filters, multi-column sorting (with relationship
  # joins & mapped-priority SQL CASE), pagination (full/simple/cursor/none), and
  # footer aggregates against an ActiveRecord::Relation.
  class QueryBuilder
    attr_reader :relation, :model_class, :columns, :filters, :search_attributes, :search_syntax_result

    def initialize(relation:, columns:, filters:, search_attributes:, search_syntax_enabled: false)
      @relation = relation.is_a?(Class) ? relation.all : relation
      @model_class = @relation.klass
      @columns = columns
      @filters = filters
      @search_attributes = search_attributes.map(&:to_s)
      @search_syntax_enabled = search_syntax_enabled
      @columns_by_attr = columns.each_with_object({}) { |c, h| h[c.attribute] = c }
      @filters_by_attr = filters.each_with_object({}) { |f, h| h[f.attribute] = f }
      @filters_by_search_key = filters.each_with_object({}) do |f, h|
        key = (f.search_key_val || f.attribute).to_s.downcase
        h[key] = f
      end
      @joined_associations = []
      @search_syntax_result = nil
    end

    def apply(state:, multi_sort: true)
      rel = @relation

      rel = apply_search(rel, state.search) unless state.search.to_s.strip.empty?
      rel = apply_filters(rel, state.filters)
      rel = apply_sorting(rel, state.sort, multi_sort: multi_sort)
      rel
    end

    def apply_filters_and_search(state:)
      rel = @relation
      rel = apply_search(rel, state.search) unless state.search.to_s.strip.empty?
      apply_filters(rel, state.filters)
    end

    def paginate(rel, pagination:, pagination_type:, page:, per_page:, cursor:, primary_key:, path: nil)
      unless pagination
        rows = rel.to_a
        return {
          rows: rows,
          results: {
            "data" => rows,
            "currentPage" => 1,
            "lastPage" => 1,
            "perPage" => rows.length,
            "total" => rows.length,
            "from" => rows.empty? ? nil : 1,
            "to" => rows.empty? ? nil : rows.length,
            "hasMore" => false,
            "nextCursor" => nil,
            "prevCursor" => nil,
            "path" => path,
            "links" => []
          }
        }
      end

      case pagination_type.to_s
      when "simple"
        offset = (page - 1) * per_page
        fetched = rel.offset(offset).limit(per_page + 1).to_a
        has_more = fetched.length > per_page
        rows = has_more ? fetched.first(per_page) : fetched
        {
          rows: rows,
          results: {
            "data" => rows,
            "currentPage" => page,
            "lastPage" => nil,
            "perPage" => per_page,
            "total" => nil,
            "from" => rows.empty? ? nil : offset + 1,
            "to" => rows.empty? ? nil : offset + rows.length,
            "hasMore" => has_more,
            "nextCursor" => nil,
            "prevCursor" => nil,
            "path" => path,
            "links" => []
          }
        }
      when "cursor"
        paginate_cursor(rel, per_page: per_page, cursor: cursor, primary_key: primary_key, path: path)
      else # "full"
        total = rel.except(:order, :limit, :offset).count
        last_page = [1, (total.to_f / per_page).ceil].max
        clamped_page = [[page, 1].max, last_page].min
        offset = (clamped_page - 1) * per_page
        rows = rel.offset(offset).limit(per_page).to_a
        {
          rows: rows,
          results: {
            "data" => rows,
            "currentPage" => clamped_page,
            "lastPage" => last_page,
            "perPage" => per_page,
            "total" => total,
            "from" => rows.empty? ? nil : offset + 1,
            "to" => rows.empty? ? nil : offset + rows.length,
            "hasMore" => clamped_page < last_page,
            "nextCursor" => nil,
            "prevCursor" => nil,
            "path" => path,
            "links" => []
          }
        }
      end
    end

    def compute_aggregates(filtered_relation:, page_rows:, visible_columns:)
      aggregates = {}
      visible_columns.each do |col|
        cfg = col.aggregate_config
        next unless cfg

        type = cfg[:type]
        scope = cfg[:scope]
        val = if scope == "page"
                compute_page_aggregate(page_rows, col.attribute, type)
              else
                compute_sql_aggregate(filtered_relation, col.attribute, type)
              end

        formatted = if cfg[:format].respond_to?(:call)
                      cfg[:format].call(val).to_s
                    elsif val.nil?
                      "—"
                    elsif val.is_a?(Float)
                      format("%.2f", val)
                    else
                      val.to_s
                    end

        aggregates[col.attribute] = { "value" => val, "formatted" => formatted }
      end
      aggregates
    end

    def self.read_attribute(record, path)
      parts = path.to_s.split(".")
      cur = record
      parts.each do |part|
        return nil if cur.nil?

        cur = if cur.is_a?(Hash)
                cur.key?(part) ? cur[part] : cur[part.to_sym]
              elsif cur.respond_to?(part)
                cur.public_send(part)
              end
      end
      cur
    end

    private

    def apply_search(rel, raw_query)
      query_text = raw_query.to_s.strip
      return rel if query_text.empty?

      if @search_syntax_enabled
        allowed = @filters_by_search_key.keys
        @search_syntax_result = SearchSyntax.parse(query_text, allowed_keys: allowed)
        @search_syntax_result.tokens.each do |tok|
          next unless tok["valid"]

          rel = apply_search_token(rel, tok)
        end
        query_text = @search_syntax_result.free_text.strip
      end

      return rel if query_text.empty? || @search_attributes.empty?

      conn = @model_class.connection
      escaped = ActiveRecord::Base.sanitize_sql_like(query_text.downcase, "!")
      pattern = "%#{escaped}%"
      or_clauses = []
      binds = []

      @search_attributes.each do |attr|
        col_def = @columns_by_attr[attr]
        rel, qualified = resolve_column(rel, attr)
        next unless qualified

        if col_def&.search_map.is_a?(Hash)
          matched_keys = col_def.search_map.select { |_k, label| label.to_s.downcase.include?(query_text.downcase) }.keys.map(&:to_s)
          if matched_keys.any?
            placeholders = matched_keys.map { "?" }.join(", ")
            or_clauses << "#{qualified} IN (#{placeholders})"
            binds.concat(matched_keys)
          end
        else
          or_clauses << "LOWER(CAST(#{qualified} AS TEXT)) LIKE ? ESCAPE '!'"
          binds << pattern
        end
      end

      return rel.none if or_clauses.empty?

      rel.where(or_clauses.join(" OR "), *binds)
    end

    def apply_search_token(rel, tok)
      key = tok["key"]
      negated = tok["negated"]
      op = tok["operator"]
      val = tok["value"]

      if key == "is"
        # Shorthand e.g. is:admin -> boolean filter `is_admin` or `admin`
        filter = @filters_by_search_key[val.to_s.downcase] || @filters_by_search_key["is_#{val.to_s.downcase}"]
        return rel unless filter

        return apply_single_filter(rel, filter, Clause::EQUALS, negated ? "false" : "true")
      end

      filter = @filters_by_search_key[key]
      return rel unless filter

      clause = case op
               when "between" then Clause::BETWEEN
               when ">=" then filter.type == "date" ? Clause::ON_OR_AFTER : Clause::GREATER_THAN_OR_EQUAL
               when "<=" then filter.type == "date" ? Clause::ON_OR_BEFORE : Clause::LESS_THAN_OR_EQUAL
               when ">" then filter.type == "date" ? Clause::AFTER : Clause::GREATER_THAN
               when "<" then filter.type == "date" ? Clause::BEFORE : Clause::LESS_THAN
               when "in" then negated ? Clause::NOT_IN : Clause::IN
               else negated ? Clause::NOT_EQUALS : Clause::EQUALS
               end

      apply_single_filter(rel, filter, clause, val)
    end

    def apply_filters(rel, active_filters)
      Array(active_filters).each do |af|
        attr = (af["attribute"] || af[:attribute]).to_s
        clause = (af["clause"] || af[:clause] || Clause::EQUALS).to_s
        value = af.key?("value") ? af["value"] : af[:value]
        filter = @filters_by_attr[attr]
        next unless filter
        next unless Clause.valid?(clause)

        rel = apply_single_filter(rel, filter, clause, value)
      end
      rel
    end

    def apply_single_filter(rel, filter, clause, value)
      if filter.custom_query_proc
        return filter.custom_query_proc.call(rel, value, clause)
      end

      rel, qualified = resolve_column(rel, filter.attribute)
      return rel unless qualified

      case clause
      when Clause::IS_SET
        rel.where("#{qualified} IS NOT NULL AND CAST(#{qualified} AS TEXT) != ''")
      when Clause::IS_NOT_SET
        rel.where("#{qualified} IS NULL OR CAST(#{qualified} AS TEXT) = ''")
      when Clause::EQUALS
        coerced = coerce_filter_value(filter, value)
        rel.where("#{qualified} = ?", coerced)
      when Clause::NOT_EQUALS
        coerced = coerce_filter_value(filter, value)
        rel.where("#{qualified} != ? OR #{qualified} IS NULL", coerced)
      when Clause::CONTAINS
        escaped = ActiveRecord::Base.sanitize_sql_like(value.to_s.downcase, "!")
        rel.where("LOWER(CAST(#{qualified} AS TEXT)) LIKE ? ESCAPE '!'", "%#{escaped}%")
      when Clause::NOT_CONTAINS
        escaped = ActiveRecord::Base.sanitize_sql_like(value.to_s.downcase, "!")
        rel.where("LOWER(CAST(#{qualified} AS TEXT)) NOT LIKE ? ESCAPE '!' OR #{qualified} IS NULL", "%#{escaped}%")
      when Clause::STARTS_WITH
        escaped = ActiveRecord::Base.sanitize_sql_like(value.to_s.downcase, "!")
        rel.where("LOWER(CAST(#{qualified} AS TEXT)) LIKE ? ESCAPE '!'", "#{escaped}%")
      when Clause::ENDS_WITH
        escaped = ActiveRecord::Base.sanitize_sql_like(value.to_s.downcase, "!")
        rel.where("LOWER(CAST(#{qualified} AS TEXT)) LIKE ? ESCAPE '!'", "%#{escaped}")
      when Clause::GREATER_THAN, Clause::AFTER
        rel.where("#{qualified} > ?", coerce_filter_value(filter, value))
      when Clause::GREATER_THAN_OR_EQUAL, Clause::ON_OR_AFTER
        rel.where("#{qualified} >= ?", coerce_filter_value(filter, value))
      when Clause::LESS_THAN, Clause::BEFORE
        rel.where("#{qualified} < ?", coerce_filter_value(filter, value))
      when Clause::LESS_THAN_OR_EQUAL, Clause::ON_OR_BEFORE
        rel.where("#{qualified} <= ?", coerce_filter_value(filter, value))
      when Clause::BETWEEN
        arr = Array(value)
        low, high = arr[0], arr[1]
        rel = rel.where("#{qualified} >= ?", coerce_filter_value(filter, low)) unless low.nil? || low.to_s.empty?
        rel = rel.where("#{qualified} <= ?", coerce_filter_value(filter, high)) unless high.nil? || high.to_s.empty?
        rel
      when Clause::IN
        vals = Array(value).reject { |v| v.nil? || v.to_s.empty? }
        vals.empty? ? rel : rel.where("#{qualified} IN (?)", vals)
      when Clause::NOT_IN
        vals = Array(value).reject { |v| v.nil? || v.to_s.empty? }
        vals.empty? ? rel : rel.where("#{qualified} NOT IN (?) OR #{qualified} IS NULL", vals)
      else
        rel
      end
    end

    def coerce_filter_value(filter, value)
      case filter.type
      when "boolean"
        ActiveModel::Type::Boolean.new.cast(value)
      when "numeric"
        value.to_s.include?(".") ? value.to_f : value.to_i
      else
        value
      end
    end

    def apply_sorting(rel, sort_entries, multi_sort:)
      entries = Array(sort_entries)
      entries = entries.first(1) unless multi_sort
      return rel if entries.empty?

      orders = []
      entries.each do |entry|
        attr = (entry["attribute"] || entry[:attribute]).to_s
        dir = (entry["direction"] || entry[:direction]).to_s.downcase == "desc" ? "DESC" : "ASC"
        col = @columns_by_attr[attr]
        next unless col&.sortable_flag

        if col.sort_query_proc
          rel = col.sort_query_proc.call(rel, dir.downcase.to_sym)
          next
        end

        rel, qualified = resolve_column(rel, attr)
        next unless qualified

        if col.sort_map.is_a?(Hash) && col.sort_map.any?
          conn = @model_class.connection
          cases = col.sort_map.map { |k, v| "WHEN #{conn.quote(k.to_s)} THEN #{conn.quote(v)}" }.join(" ")
          orders << Arel.sql("CASE #{qualified} #{cases} ELSE NULL END #{dir}")
        else
          orders << Arel.sql("#{qualified} #{dir}")
        end
      end

      orders.empty? ? rel : rel.reorder(*orders)
    end

    # Resolves `column` or relationship dot-path `company.country.name` safely via ActiveRecord reflections.
    def resolve_column(rel, attr)
      conn = @model_class.connection
      parts = attr.to_s.split(".")
      if parts.length == 1
        col_name = parts[0]
        return [rel, nil] unless @model_class.column_names.include?(col_name)

        return [rel, "#{conn.quote_table_name(@model_class.table_name)}.#{conn.quote_column_name(col_name)}"]
      end

      assoc_parts = parts[0..-2]
      col_name = parts.last
      cur_klass = @model_class

      assoc_parts.each do |assoc_name|
        refl = cur_klass.reflect_on_association(assoc_name.to_sym)
        return [rel, nil] unless refl

        cur_klass = refl.klass
      end

      return [rel, nil] unless cur_klass.column_names.include?(col_name)

      join_nested = assoc_parts.reverse.inject(nil) { |acc, name| acc ? { name.to_sym => acc } : name.to_sym }
      rel = rel.left_outer_joins(join_nested)
      qualified = "#{conn.quote_table_name(cur_klass.table_name)}.#{conn.quote_column_name(col_name)}"
      [rel, qualified]
    end

    def paginate_cursor(rel, per_page:, cursor:, primary_key:, path:)
      conn = @model_class.connection
      pk_col = "#{conn.quote_table_name(@model_class.table_name)}.#{conn.quote_column_name(primary_key)}"
      rel = rel.reorder(Arel.sql("#{pk_col} ASC"))

      direction = "next"
      if cursor
        decoded = JSON.parse(Base64.urlsafe_decode64(cursor))
        last_id = decoded["id"]
        direction = decoded["dir"] || "next"
        if direction == "prev"
          rel = rel.where("#{pk_col} < ?", last_id).reorder(Arel.sql("#{pk_col} DESC"))
        else
          rel = rel.where("#{pk_col} > ?", last_id)
        end
      end

      fetched = rel.limit(per_page + 1).to_a
      has_more = fetched.length > per_page
      rows = has_more ? fetched.first(per_page) : fetched
      rows.reverse! if direction == "prev"

      next_cursor = if (direction == "next" && has_more) || (direction == "prev" && rows.any?)
                      last_val = self.class.read_attribute(rows.last, primary_key)
                      Base64.urlsafe_encode64(JSON.generate({ "id" => last_val, "dir" => "next" }), padding: false) if last_val
                    end
      prev_cursor = if (direction == "next" && cursor && rows.any?) || (direction == "prev" && has_more)
                      first_val = self.class.read_attribute(rows.first, primary_key)
                      Base64.urlsafe_encode64(JSON.generate({ "id" => first_val, "dir" => "prev" }), padding: false) if first_val
                    end

      {
        rows: rows,
        results: {
          "data" => rows,
          "currentPage" => nil,
          "lastPage" => nil,
          "perPage" => per_page,
          "total" => nil,
          "from" => nil,
          "to" => nil,
          "hasMore" => has_more,
          "nextCursor" => next_cursor,
          "prevCursor" => prev_cursor,
          "path" => path,
          "links" => []
        }
      }
    rescue ArgumentError, JSON::ParserError
      paginate_cursor(rel, per_page: per_page, cursor: nil, primary_key: primary_key, path: path)
    end

    def compute_sql_aggregate(rel, attr, agg_type)
      return nil unless @model_class.column_names.include?(attr)

      clean = rel.except(:order, :limit, :offset)
      case agg_type
      when "sum" then clean.sum(attr) || 0
      when "avg" then clean.average(attr)&.to_f
      when "min" then clean.minimum(attr)
      when "max" then clean.maximum(attr)
      when "count" then clean.where.not(attr => nil).count
      end
    end

    def compute_page_aggregate(rows, attr, agg_type)
      vals = rows.filter_map { |r| self.class.read_attribute(r, attr) }
      return 0 if vals.empty? && %w[sum count].include?(agg_type)
      return nil if vals.empty?

      case agg_type
      when "count" then vals.length
      when "sum" then vals.sum(&:to_f)
      when "avg" then vals.sum(&:to_f) / vals.length
      when "min" then vals.min
      when "max" then vals.max
      end
    end
  end
end
