# frozen_string_literal: true

require "json"

module InertiaTable
  # In-memory store fallback when the app hasn't migrated `inertia_table_views` yet.
  class MemoryViewsStore
    def initialize
      @records = []
      @next_id = 1
    end

    def list(table_key:, user_id:)
      @records.select { |r| r["table_key"] == table_key && (user_id.nil? || r["user_id"].to_s == user_id.to_s) }
    end

    def create(table_key:, user_id:, name:, state:, is_default: false)
      clear_defaults(table_key, user_id) if is_default
      rec = {
        "id" => @next_id,
        "table_key" => table_key,
        "user_id" => user_id,
        "name" => name,
        "state" => state,
        "isDefault" => Boolean(is_default),
        "createdAt" => Time.now.utc.iso8601
      }
      @next_id += 1
      @records << rec
      rec
    end

    def update(id:, table_key:, user_id:, name: nil, is_default: nil)
      rec = find(id, table_key, user_id)
      return nil unless rec

      clear_defaults(table_key, user_id) if is_default
      rec["name"] = name if name
      rec["isDefault"] = is_default unless is_default.nil?
      rec
    end

    def delete(id:, table_key:, user_id:)
      rec = find(id, table_key, user_id)
      return false unless rec

      @records.delete(rec)
      true
    end

    private

    def find(id, table_key, user_id)
      @records.find do |r|
        r["id"].to_s == id.to_s && r["table_key"] == table_key && (user_id.nil? || r["user_id"].to_s == user_id.to_s)
      end
    end

    def clear_defaults(table_key, user_id)
      list(table_key: table_key, user_id: user_id).each { |r| r["isDefault"] = false }
    end

    def Boolean(v)
      !!v
    end
  end

  # ActiveRecord-backed store using `inertia_table_views` table.
  class ActiveRecordViewsStore
    def initialize(model_class)
      @model_class = model_class
    end

    def list(table_key:, user_id:)
      scope = @model_class.where(table_key: table_key)
      scope = scope.where(user_id: user_id.to_s) unless user_id.nil?
      scope.order(:id).map { |r| serialize(r) }
    end

    def create(table_key:, user_id:, name:, state:, is_default: false)
      clear_defaults(table_key, user_id) if is_default
      rec = @model_class.create!(
        table_key: table_key,
        user_id: user_id&.to_s,
        name: name,
        state_json: JSON.generate(state),
        is_default: !!is_default
      )
      serialize(rec)
    end

    def update(id:, table_key:, user_id:, name: nil, is_default: nil)
      rec = find_record(id, table_key, user_id)
      return nil unless rec

      clear_defaults(table_key, user_id) if is_default
      attrs = {}
      attrs[:name] = name if name
      attrs[:is_default] = !!is_default unless is_default.nil?
      rec.update!(attrs)
      serialize(rec)
    end

    def delete(id:, table_key:, user_id:)
      rec = find_record(id, table_key, user_id)
      return false unless rec

      rec.destroy!
      true
    end

    private

    def find_record(id, table_key, user_id)
      scope = @model_class.where(id: id, table_key: table_key)
      scope = scope.where(user_id: user_id.to_s) unless user_id.nil?
      scope.first
    end

    def clear_defaults(table_key, user_id)
      scope = @model_class.where(table_key: table_key, is_default: true)
      scope = scope.where(user_id: user_id.to_s) unless user_id.nil?
      scope.update_all(is_default: false)
    end

    def serialize(rec)
      {
        "id" => rec.id,
        "name" => rec.name,
        "state" => JSON.parse(rec.state_json || "{}"),
        "isDefault" => !!rec.is_default,
        "createdAt" => rec.created_at&.utc&.iso8601
      }
    end
  end

  class Views
    attr_reader :scope_user_flag, :user_resolver_proc, :allow_create_flag,
                :allow_delete_flag, :allow_default_flag, :store

    def self.make(scope_user: nil, user_resolver: nil, store: nil)
      new(scope_user: scope_user, user_resolver: user_resolver, store: store)
    end

    def initialize(scope_user: nil, user_resolver: nil, store: nil)
      @scope_user_flag = scope_user.nil? ? InertiaTable.configuration.default_scope_user : scope_user
      @user_resolver_proc = user_resolver
      @allow_create_flag = true
      @allow_delete_flag = true
      @allow_default_flag = true
      @store = store
    end

    def scope_user(flag = true)
      @scope_user_flag = flag
      self
    end

    def resolve_user_id(default_user_id)
      return nil unless @scope_user_flag
      return @user_resolver_proc.call if @user_resolver_proc

      default_user_id
    end

    def resolved_store
      @store || InertiaTable.configuration.views_store || default_store
    end

    def to_h(table_key:, user_id:, active_id: nil)
      scoped_user = resolve_user_id(user_id)
      items = resolved_store.list(table_key: table_key, user_id: scoped_user)
      {
        "enabled" => true,
        "items" => items,
        "activeId" => active_id,
        "allowCreate" => @allow_create_flag,
        "allowDelete" => @allow_delete_flag,
        "allowDefault" => @allow_default_flag
      }
    end

    private

    def default_store
      @default_store ||= MemoryViewsStore.new
    end
  end
end
