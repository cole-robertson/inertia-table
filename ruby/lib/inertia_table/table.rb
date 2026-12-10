# frozen_string_literal: true

module InertiaTable
  class Table
    class << self
      def make(**kwargs)
        new(**kwargs)
      end

      # Anonymous fluent table builder:
      #   InertiaTable::Table.build(User.all, columns: [...], filters: [...])
      def build(relation, **opts)
        AnonymousTable.new(relation, **opts)
      end

      def table_registry
        @table_registry ||= {}
      end

      def inherited(subclass)
        super
        table_registry[subclass.name] = subclass if subclass.name
      end

      def lookup(class_name)
        table_registry[class_name] || Object.const_get(class_name)
      rescue NameError
        nil
      end
    end

    attr_accessor :table_name, :prop_name_val, :reload_props_list, :per_page_options_list,
                  :default_per_page_val, :pagination_enabled, :pagination_type_val,
                  :infinite_scroll_val, :scroll_position_val, :sticky_header_val,
                  :reorderable_columns_val, :resizable_columns_val, :multi_sort_val,
                  :bulk_selection_type_val, :remember_state_key_val, :search_autofocus_val,
                  :search_syntax_enabled_val, :search_syntax_help_val, :part_classes_hash,
                  :meta_hash

    def initialize(**_kwargs)
      cfg = InertiaTable.configuration
      @table_name = "default"
      @prop_name_val = nil
      @reload_props_list = Array(cfg.default_reload_props)
      @per_page_options_list = cfg.per_page_options.dup
      @default_per_page_val = cfg.default_per_page
      @pagination_enabled = true
      @pagination_type_val = cfg.pagination_type
      @infinite_scroll_val = false
      @scroll_position_val = cfg.scroll_position_after_page_change
      @sticky_header_val = cfg.sticky_header
      @reorderable_columns_val = cfg.reorderable_columns
      @resizable_columns_val = cfg.resizable_columns
      @multi_sort_val = true
      @bulk_selection_type_val = :all
      @remember_state_key_val = nil
      @search_autofocus_val = false
      @search_syntax_enabled_val = false
      @search_syntax_help_val = true
      @part_classes_hash = {}
      @meta_hash = {}
      @expandable_when = nil
      @expandable_data = nil
      @expandable_enabled = false
    end

    # Override in subclasses
    def resource = raise NotImplementedError, "#{self.class}#resource must return an ActiveRecord::Relation or Model class"
    def columns = []
    def filters = []
    def actions = []
    def exports = []
    def views = nil
    def empty_state = EmptyState.make
    def default_sort = []
    def search_attributes = []
    def primary_key = "id"
    def row_url(_record, _url) = nil
    def row_selectable?(_record) = true
    def data_attributes_for_record(_record, _serialized) = {}
    def prepare_records(_records, _visible_columns) = nil
    def transform_record(record, visible_columns) = default_transform_record(record, visible_columns)

    # Fluent instance configuration
    def as(name)
      @table_name = name.to_s
      self
    end

    def prop_name(name)
      @prop_name_val = name.to_s
      self
    end

    def reload_props(*props)
      @reload_props_list = props.flatten.map(&:to_s)
      self
    end

    def reload_all_props
      @reload_props_list = ["*"]
      self
    end

    def default_per_page(n)
      @default_per_page_val = n.to_i
      self
    end

    def per_page_options(list)
      @per_page_options_list = list.map(&:to_i)
      self
    end

    def pagination(type = :full)
      if type == false
        @pagination_enabled = false
      else
        @pagination_enabled = true
        @pagination_type_val = type
      end
      self
    end

    def infinite_scroll(mode = :auto, label: nil)
      @infinite_scroll_val = if mode == false
                               false
                             elsif label
                               { "mode" => mode.to_s, "label" => label }
                             else
                               { "mode" => mode.to_s }
                             end
      self
    end

    def sticky_header(flag = true)
      @sticky_header_val = flag
      self
    end

    def reorderable_columns(flag = true)
      @reorderable_columns_val = flag
      self
    end

    def resizable_columns(flag = true)
      @resizable_columns_val = flag
      self
    end

    def multi_sort(flag = true)
      @multi_sort_val = flag
      self
    end

    def search_syntax(enabled = true, help: true)
      @search_syntax_enabled_val = enabled
      @search_syntax_help_val = help
      self
    end

    def remember_state(key)
      @remember_state_key_val = key.to_s
      self
    end

    def expandable(enabled = true, when_proc: nil, data: nil)
      @expandable_enabled = enabled
      @expandable_when = when_proc
      @expandable_data = data
      self
    end

    def to_inertia_prop(request: nil, params: nil, user: nil, path: nil, context: {})
      raw_params = params || (request&.query_parameters || {})
      state = State.from_params(raw_params, table_name: @table_name)

      all_columns = columns
      ui_columns = all_columns.reject(&:export_only_flag)
      all_filters = filters
      all_actions = actions
      all_exports = exports
      views_cfg = views

      default_cols = ui_columns.select(&:visible_flag).map(&:attribute)
      default_sorts = normalize_default_sort(default_sort)

      effective_per_page = if state.per_page && @per_page_options_list.include?(state.per_page)
                             state.per_page
                           else
                             @default_per_page_val || @per_page_options_list.first || 15
                           end

      effective_sort = state.sort.any? ? state.sort : default_sorts
      effective_columns = state.columns.any? ? state.columns : default_cols

      state.per_page = effective_per_page
      state.sort = effective_sort
      state.columns = effective_columns

      searchable_attrs = (
        Array(search_attributes).map(&:to_s) +
        ui_columns.select(&:searchable_flag).map(&:attribute)
      ).uniq

      qb = QueryBuilder.new(
        relation: resource,
        columns: ui_columns,
        filters: all_filters,
        search_attributes: searchable_attrs,
        search_syntax_enabled: @search_syntax_enabled_val
      )

      filtered_rel = qb.apply_filters_and_search(state: state)
      sorted_rel = qb.apply(state: state, multi_sort: @multi_sort_val)
      paginated = qb.paginate(
        sorted_rel,
        pagination: @pagination_enabled,
        pagination_type: @pagination_type_val,
        page: state.page,
        per_page: effective_per_page,
        cursor: state.cursor,
        primary_key: primary_key,
        path: path || request&.path
      )

      page_rows = paginated[:rows]
      visible_col_objs = ui_columns.select { |c| !c.toggleable_flag || effective_columns.include?(c.attribute) }

      # Eager-load relationship columns to avoid N+1
      aggregates = qb.compute_aggregates(
        filtered_relation: filtered_rel,
        page_rows: page_rows,
        visible_columns: visible_col_objs
      )

      serialized_rows = []
      row_meta = {}
      pk = primary_key.to_s
      has_bulk_actions = all_actions.any?(&:bulk_action_flag) || all_exports.any?(&:selected_only_flag)

      prepare_records(page_rows, visible_col_objs)

      page_rows.each do |record|
        row_hash = transform_record(record, visible_col_objs)
        row_key = QueryBuilder.read_attribute(record, pk).to_s
        serialized_rows << row_hash
        row_meta[row_key] = build_row_meta(record, row_hash, visible_col_objs, all_actions, user: user)
      end

      results = paginated[:results].merge("data" => serialized_rows)

      user_id = resolve_user_id(user)
      endpoints = build_endpoints(user_id: user_id, context: context, has_actions: all_actions.any?, has_editable: ui_columns.any?(&:editable_config), has_expand: @expandable_enabled, has_lazy_filters: all_filters.any?(&:lazy_options_flag), has_exports: all_exports.any?, has_views: !views_cfg.nil?)

      search_syntax_payload = if @search_syntax_enabled_val
                                {
                                  "enabled" => true,
                                  "help" => @search_syntax_help_val,
                                  "keys" => all_filters.map do |f|
                                    k = f.search_key_val || f.attribute
                                    { "key" => k, "label" => f.label, "type" => f.type, "examples" => ["#{k}:..."] }
                                  end,
                                  "tokens" => qb.search_syntax_result&.tokens || [],
                                  "diagnostics" => qb.search_syntax_result&.diagnostics || []
                                }
                              end

      {
        "version" => 1,
        "name" => @table_name,
        "primaryKey" => pk,
        "propName" => @prop_name_val,
        "reloadProps" => @reload_props_list,
        "columns" => ui_columns.map(&:to_h),
        "filters" => all_filters.map(&:to_h),
        "actions" => all_actions.map(&:to_h),
        "exports" => all_exports.map(&:to_h),
        "views" => views_cfg&.to_h(table_key: table_identifier, user_id: user_id, active_id: state.view_id),
        "emptyState" => empty_state&.to_h,
        "results" => results,
        "aggregates" => aggregates,
        "state" => state.to_h,
        "defaults" => {
          "sort" => default_sorts,
          "columns" => default_cols,
          "perPage" => @default_per_page_val || @per_page_options_list.first || 15,
          "filters" => []
        },
        "search" => searchable_attrs,
        "searchAutofocus" => @search_autofocus_val,
        "searchSyntax" => search_syntax_payload,
        "multiSort" => @multi_sort_val,
        "pagination" => @pagination_enabled,
        "paginationType" => @pagination_enabled ? @pagination_type_val.to_s : nil,
        "infiniteScroll" => @infinite_scroll_val,
        "perPageOptions" => @per_page_options_list,
        "scrollPositionAfterPageChange" => camelize_scroll(@scroll_position_val),
        "stickyHeader" => @sticky_header_val,
        "reorderableColumns" => @reorderable_columns_val,
        "resizableColumns" => @resizable_columns_val,
        "expandable" => @expandable_enabled,
        "selectable" => has_bulk_actions,
        "bulkSelectionType" => @bulk_selection_type_val.to_s,
        "rememberStateKey" => @remember_state_key_val,
        "endpoints" => endpoints,
        "rowMeta" => row_meta,
        "partClasses" => @part_classes_hash,
        "meta" => @meta_hash
      }
    end
    alias as_json to_inertia_prop

    # Server-side endpoint executors
    def execute_action(action_key:, selection:, data: {}, state_params: {}, user: nil)
      action = actions.find { |a| a.key == action_key.to_s }
      raise ArgumentError, "Unknown action: #{action_key}" unless action

      rel = resolve_selected_relation(selection: selection, state_params: state_params)
      keys = rel.pluck(primary_key)

      action.before_proc&.call(keys, data)
      result = nil

      rel.find_each(batch_size: action.chunk_size_val) do |record|
        next unless action.authorized_for?(record, user: user)

        if action.handle_proc
          result = case action.handle_proc.arity
                   when 1 then action.handle_proc.call(record)
                   when 2 then action.handle_proc.call(record, data)
                   else action.handle_proc.call(record, data, user)
                   end
        end
      end

      after_result = action.after_proc&.call(keys, data)
      redirect_url = after_result.is_a?(Hash) ? after_result[:redirect] : (result.is_a?(Hash) ? result[:redirect] : nil)
      { ok: true, count: keys.length, redirect: redirect_url }.compact
    end

    def execute_inline_edit(row_key:, attribute:, value:, user: nil)
      col = columns.find { |c| c.attribute == attribute.to_s }
      raise ArgumentError, "Column not editable: #{attribute}" unless col&.editable_config

      record = resource.find_by!(primary_key => row_key)
      if col.edit_authorizer && !col.edit_authorizer.call(record, user)
        return { ok: false, status: 403, error: "Not authorized to edit #{col.header}" }
      end

      validation_error = validate_edit_value(col, value, record)
      return { ok: false, status: 422, error: validation_error } if validation_error

      if col.edit_saver
        col.edit_saver.call(record, value, user)
      else
        record.update!(col.attribute => value)
      end

      col.after_edit_proc&.call(record, value, user)
      { ok: true, status: 200 }
    rescue ActiveRecord::RecordInvalid => e
      { ok: false, status: 422, error: e.record.errors.full_messages.first || e.message }
    end

    def execute_expand(row_key:, user: nil)
      raise ArgumentError, "Table is not expandable" unless @expandable_enabled

      record = resource.find_by!(primary_key => row_key)
      if @expandable_when.respond_to?(:call)
        allowed = @expandable_when.arity == 1 ? @expandable_when.call(record) : @expandable_when.call(record, user)
        return { ok: false, status: 403, error: "Forbidden" } unless allowed
      end

      data = @expandable_data.respond_to?(:call) ? @expandable_data.call(record) : record.as_json
      { ok: true, status: 200, data: data }
    end

    def execute_lazy_filter_options(attribute:)
      filter = filters.find { |f| f.attribute == attribute.to_s }
      raise ArgumentError, "Unknown filter: #{attribute}" unless filter

      { options: filter.load_lazy_options }
    end

    def execute_export(export_key:, selection: nil, state_params: {}, user: nil)
      exp = exports.find { |e| e.key == export_key.to_s }
      raise ArgumentError, "Unknown export: #{export_key}" unless exp

      if exp.authorize_proc && !exp.authorize_proc.call(user)
        raise SecurityError, "Not authorized to run export #{export_key}"
      end

      rel = if selection && (selection["all"] || Array(selection["keys"]).any?)
              resolve_selected_relation(selection: selection, state_params: state_params)
            else
              state = State.from_params(state_params, table_name: @table_name)
              qb = QueryBuilder.new(
                relation: resource,
                columns: columns,
                filters: filters,
                search_attributes: (Array(search_attributes).map(&:to_s) + columns.select(&:searchable_flag).map(&:attribute)).uniq,
                search_syntax_enabled: @search_syntax_enabled_val
              )
              qb.apply(state: state, multi_sort: @multi_sort_val)
            end

      if exp.queued_flag && exp.queue_job_proc
        job_res = exp.queue_job_proc.call(rel, exp, user)
        return { queued: true, result: job_res }
      end

      if exp.custom_handler
        return exp.custom_handler.call(rel, exp, user)
      end

      exp.generate(
        columns: columns,
        rows: rel.to_a,
        value_reader: ->(rec, attr) { QueryBuilder.read_attribute(rec, attr) }
      )
    end

    def table_identifier
      "#{self.class.name || "AnonymousTable"}:#{@table_name}"
    end

    private

    def default_transform_record(record, visible_columns)
      pk = primary_key.to_s
      out = { pk => QueryBuilder.read_attribute(record, pk) }
      visible_columns.each do |col|
        next if col.type == "action"

        out[col.attribute] = QueryBuilder.read_attribute(record, col.attribute)
      end
      out
    end

    def build_row_meta(record, row_hash, visible_columns, all_actions, user:)
      meta = {}

      if (r_url = row_url(record, Url.new))
        meta["url"] = r_url.is_a?(Url) ? r_url.to_h : Url.make(r_url.to_s).to_h
      end

      meta["selectable"] = false unless row_selectable?(record)

      if @expandable_enabled
        can_expand = if @expandable_when.respond_to?(:call)
                       @expandable_when.arity == 1 ? @expandable_when.call(record) : @expandable_when.call(record, user)
                     else
                       true
                     end
        meta["expandable"] = !!can_expand
      end

      formatted = {}
      cell_urls = {}
      images = {}
      editable_cols = {}

      visible_columns.each do |col|
        next if col.type == "action"

        raw = QueryBuilder.read_attribute(record, col.attribute)
        fmt = col.format_value(raw, record)
        formatted[col.attribute] = fmt if fmt != raw

        if col.url_proc
          u = col.url_proc.arity == 1 ? col.url_proc.call(record) : col.url_proc.call(record, Url.new)
          cell_urls[col.attribute] = u.is_a?(Url) ? u.to_h : Url.make(u.to_s).to_h if u
        end

        if col.image_proc
          img = col.image_proc.arity == 1 ? col.image_proc.call(record) : col.image_proc.call(record, Image.new)
          if img.is_a?(Array)
            images[col.attribute] = img.map { |i| i.is_a?(Image) ? i.to_h : Image.make(i.to_s).to_h }
          elsif img
            images[col.attribute] = img.is_a?(Image) ? img.to_h : Image.make(img.to_s).to_h
          end
        end

        if col.editable_config && col.edit_authorizer
          editable_cols[col.attribute] = !!col.edit_authorizer.call(record, user)
        end
      end

      meta["formatted"] = formatted unless formatted.empty?
      meta["cellUrls"] = cell_urls unless cell_urls.empty?
      meta["images"] = images unless images.empty?
      meta["editableColumns"] = editable_cols unless editable_cols.empty?

      row_action_overrides = {}
      all_actions.select(&:row_action_flag).each do |act|
        ov = act.resolve_row_override(record, user: user)
        row_action_overrides[act.key] = ov if ov
      end
      meta["actions"] = row_action_overrides unless row_action_overrides.empty?

      data_attrs = data_attributes_for_record(record, row_hash)
      if data_attrs.is_a?(Hash) && data_attrs.any?
        meta["dataAttributes"] = data_attrs.transform_keys(&:to_s).transform_values(&:to_s)
      end

      meta
    end

    def build_endpoints(user_id:, context:, has_actions:, has_editable:, has_expand:, has_lazy_filters:, has_exports:, has_views:)
      return {} if self.class.name.nil? || self.class == AnonymousTable

      prefix = InertiaTable.configuration.route_prefix.chomp("/")
      signer = Signer.new
      base_payload = {
        "table_class" => self.class.name,
        "table_name" => @table_name,
        "user_id" => user_id,
        "context" => context
      }

      ep = {}
      ep["action"] = "#{prefix}/action?token=#{signer.sign(base_payload.merge("purpose" => "action"))}" if has_actions
      ep["edit"] = "#{prefix}/edit?token=#{signer.sign(base_payload.merge("purpose" => "edit"))}" if has_editable
      ep["expand"] = "#{prefix}/expand?token=#{signer.sign(base_payload.merge("purpose" => "expand"))}" if has_expand
      ep["filterOptions"] = "#{prefix}/filter_options?token=#{signer.sign(base_payload.merge("purpose" => "filter_options"))}" if has_lazy_filters
      ep["export"] = "#{prefix}/export?token=#{signer.sign(base_payload.merge("purpose" => "export"))}" if has_exports
      ep["views"] = "#{prefix}/views?token=#{signer.sign(base_payload.merge("purpose" => "views"))}" if has_views
      ep
    end

    def resolve_selected_relation(selection:, state_params:)
      sel = selection || {}
      pk = primary_key.to_s
      if sel["all"] == true || sel["all"] == "1"
        state = State.from_params(state_params, table_name: @table_name)
        qb = QueryBuilder.new(
          relation: resource,
          columns: columns,
          filters: filters,
          search_attributes: (Array(search_attributes).map(&:to_s) + columns.select(&:searchable_flag).map(&:attribute)).uniq,
          search_syntax_enabled: @search_syntax_enabled_val
        )
        rel = qb.apply_filters_and_search(state: state)
        excluded = Array(sel["excluded"])
        rel = rel.where.not(pk => excluded) if excluded.any?
        rel
      else
        keys = Array(sel["keys"])
        keys.empty? ? resource.none : resource.where(pk => keys)
      end
    end

    def validate_edit_value(col, value, record)
      editor = col.editable_config["editor"]
      rules = col.edit_rules || {}

      if rules[:required] && (value.nil? || value.to_s.strip.empty?)
        return "#{col.header} is required"
      end

      unless value.nil? || value.to_s.empty?
        case editor
        when "number"
          num = Float(value) rescue nil
          return "#{col.header} must be a number" if num.nil?
          return "#{col.header} must be at least #{rules[:min]}" if rules[:min] && num < rules[:min]
          return "#{col.header} must be at most #{rules[:max]}" if rules[:max] && num > rules[:max]
        when "dropdown"
          allowed = Array(col.editable_config["options"]).map { |o| o["value"].to_s }
          current_val = QueryBuilder.read_attribute(record, col.attribute).to_s
          unless allowed.include?(value.to_s) || value.to_s == current_val
            return "#{col.header} is not an allowed option"
          end
        when "multiselect"
          return "#{col.header} must be a list" unless value.is_a?(Array)
        when "date"
          return "#{col.header} must be YYYY-MM-DD" unless value.to_s.match?(/\A\d{4}-\d{2}-\d{2}\z/)
        end

        if rules[:max_length] && value.to_s.length > rules[:max_length]
          return "#{col.header} is too long (maximum #{rules[:max_length]} characters)"
        end
      end

      if col.edit_validator
        err = col.edit_validator.call(value, record)
        return err if err.is_a?(String)
      end

      nil
    end

    def normalize_default_sort(spec)
      case spec
      when String
        State.parse_sort(spec)
      when Symbol
        [{ "attribute" => spec.to_s, "direction" => "asc" }]
      when Array
        spec.map do |item|
          if item.is_a?(Hash)
            { "attribute" => (item[:attribute] || item["attribute"]).to_s, "direction" => (item[:direction] || item["direction"] || "asc").to_s }
          else
            State.parse_sort(item.to_s).first
          end
        end.compact
      else
        []
      end
    end

    def resolve_user_id(user)
      return user.id if user.respond_to?(:id)
      return user if user.is_a?(String) || user.is_a?(Integer)

      InertiaTable.configuration.user_resolver&.call
    end

    def camelize_scroll(val)
      case val.to_s
      when "top_of_page", "topOfPage" then "topOfPage"
      when "preserve" then "preserve"
      else "topOfTable"
      end
    end
  end

  # Anonymous fluent table builder (`InertiaTable::Table.build(User.all, ...)`)
  class AnonymousTable < Table
    def initialize(relation, columns: [], filters: [], actions: [], exports: [], views: nil,
                   empty_state: nil, default_sort: [], search: [], primary_key: "id",
                   row_url: nil, **opts)
      super()
      @relation = relation
      @columns = columns
      @filters = filters
      @actions = actions
      @exports = exports
      @views = views
      @empty_state = empty_state || EmptyState.make
      @default_sort = default_sort
      @search = search
      @primary_key = primary_key.to_s
      @row_url_proc = row_url

      sticky_header(opts[:sticky_header]) if opts.key?(:sticky_header)
      reorderable_columns(opts[:reorderable_columns]) if opts.key?(:reorderable_columns)
      resizable_columns(opts[:resizable_columns]) if opts.key?(:resizable_columns)
      as(opts[:name]) if opts[:name]
      prop_name(opts[:prop_name]) if opts[:prop_name]
      default_per_page(opts[:default_per_page]) if opts[:default_per_page]
      per_page_options(opts[:per_page_options]) if opts[:per_page_options]
      pagination(opts[:pagination]) if opts.key?(:pagination)
      search_syntax(opts[:search_syntax]) if opts.key?(:search_syntax)
    end

    def resource = @relation
    def columns = @columns
    def filters = @filters
    def actions = @actions
    def exports = @exports
    def views = @views
    def empty_state = @empty_state
    def default_sort = @default_sort
    def search_attributes = @search
    def primary_key = @primary_key

    def row_url(record, url)
      return nil unless @row_url_proc

      @row_url_proc.arity == 1 ? @row_url_proc.call(record) : @row_url_proc.call(record, url)
    end
  end
end
