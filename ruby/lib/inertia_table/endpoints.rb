# frozen_string_literal: true

module InertiaTable
  module EndpointHandling
    extend ActiveSupport::Concern

    def inertia_table_action
      payload, table = resolve_signed_table!("action")
      result = table.execute_action(
        action_key: params[:action_key] || params[:action] || request_json["action"],
        selection: request_json["selection"] || {},
        data: request_json["data"] || {},
        state_params: request_json["state"] || {},
        user: inertia_table_current_user
      )
      render json: result, status: :ok
    rescue InvalidTokenError => e
      render json: { error: e.message }, status: :forbidden
    rescue ArgumentError => e
      render json: { error: e.message }, status: :unprocessable_entity
    end

    def inertia_table_edit
      _payload, table = resolve_signed_table!("edit")
      body = request_json
      result = table.execute_inline_edit(
        row_key: body["key"],
        attribute: body["attribute"],
        value: body["value"],
        user: inertia_table_current_user
      )
      render json: result, status: result[:status] || :ok
    rescue InvalidTokenError => e
      render json: { error: e.message }, status: :forbidden
    rescue ActiveRecord::RecordNotFound
      render json: { error: "Record not found" }, status: :not_found
    end

    def inertia_table_expand
      _payload, table = resolve_signed_table!("expand")
      result = table.execute_expand(
        row_key: params[:key],
        user: inertia_table_current_user
      )
      render json: result, status: result[:status] || :ok
    rescue InvalidTokenError => e
      render json: { error: e.message }, status: :forbidden
    rescue ActiveRecord::RecordNotFound
      render json: { error: "Record not found" }, status: :not_found
    end

    def inertia_table_filter_options
      _payload, table = resolve_signed_table!("filter_options")
      result = table.execute_lazy_filter_options(attribute: params[:attribute])
      render json: result, status: :ok
    rescue InvalidTokenError => e
      render json: { error: e.message }, status: :forbidden
    end

    def inertia_table_export
      _payload, table = resolve_signed_table!("export")
      body = request.get? ? {} : request_json
      export_key = params[:export] || body["export"]
      selection = if request.get?
                    {
                      "all" => params[:all] == "1",
                      "keys" => Array(params[:keys]),
                      "excluded" => Array(params[:excluded])
                    }
                  else
                    body["selection"]
                  end
      state_params = request.get? ? request.query_parameters : (body["state"] || {})

      result = table.execute_export(
        export_key: export_key,
        selection: selection,
        state_params: state_params,
        user: inertia_table_current_user
      )

      if result.is_a?(Hash) && result[:queued]
        render json: { queued: true, redirect: result.dig(:result, :redirect) }.compact, status: :accepted
      else
        send_data(
          result[:data],
          filename: result[:filename],
          type: result[:content_type],
          disposition: "attachment"
        )
      end
    rescue InvalidTokenError, SecurityError => e
      render json: { error: e.message }, status: :forbidden
    end

    def inertia_table_views
      _payload, table = resolve_signed_table!("views")
      views_cfg = table.views
      return render json: { error: "Views not enabled" }, status: :not_found unless views_cfg

      user_id = views_cfg.resolve_user_id(inertia_table_user_id)
      store = views_cfg.resolved_store
      table_key = table.table_identifier
      body = request_json

      case request.method
      when "POST"
        view = store.create(
          table_key: table_key,
          user_id: user_id,
          name: body["name"].to_s,
          state: body["state"] || {},
          is_default: !!body["isDefault"]
        )
        render json: { view: view }, status: :created
      when "PATCH", "PUT"
        view = store.update(
          id: body["id"],
          table_key: table_key,
          user_id: user_id,
          name: body["name"],
          is_default: body.key?("isDefault") ? !!body["isDefault"] : nil
        )
        render json: { view: view }, status: view ? :ok : :not_found
      when "DELETE"
        ok = store.delete(id: body["id"], table_key: table_key, user_id: user_id)
        render json: { ok: ok }, status: ok ? :ok : :not_found
      else
        render json: { views: store.list(table_key: table_key, user_id: user_id) }, status: :ok
      end
    rescue InvalidTokenError => e
      render json: { error: e.message }, status: :forbidden
    end

    private

    def inertia_table_current_user
      return current_user if respond_to?(:current_user, true)
      return Current.user if defined?(Current) && Current.respond_to?(:user)

      nil
    end

    def inertia_table_user_id
      u = inertia_table_current_user
      u.respond_to?(:id) ? u.id : u
    end

    def resolve_signed_table!(purpose)
      token = params[:token]
      payload = Signer.new.verify(
        token,
        expected_user_id: inertia_table_user_id,
        expected_purpose: purpose
      )
      klass = Table.lookup(payload["table_class"])
      raise InvalidTokenError, "Unknown table class" unless klass && klass < Table

      ctx = (payload["context"] || {}).transform_keys(&:to_sym)
      table = ctx.empty? ? klass.new : klass.new(**ctx)
      table.as(payload["table_name"]) if payload["table_name"]
      [payload, table]
    end

    def request_json
      @request_json ||= begin
        raw = request.raw_post.to_s
        raw.empty? ? {} : JSON.parse(raw)
      rescue JSON::ParserError
        {}
      end
    end
  end

  module Routing
    def inertia_table_routes(prefix: nil, controller: "inertia_table/endpoints")
      base = (prefix || InertiaTable.configuration.route_prefix).to_s.sub(%r{\A/}, "")
      scope base do
        match "action", to: "#{controller}#inertia_table_action", via: %i[post put patch delete]
        patch "edit", to: "#{controller}#inertia_table_edit"
        get "expand", to: "#{controller}#inertia_table_expand"
        get "filter_options", to: "#{controller}#inertia_table_filter_options"
        match "export", to: "#{controller}#inertia_table_export", via: %i[get post]
        match "views", to: "#{controller}#inertia_table_views", via: %i[get post patch put delete]
      end
    end
  end
end
