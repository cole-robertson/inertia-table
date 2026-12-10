# frozen_string_literal: true

require "spec_helper"
require "json"

class DemoUsersTable < InertiaTable::Table
  def initialize(scope: nil)
    super()
    @scope = scope
    sticky_header(true)
    reorderable_columns(true)
    resizable_columns(true)
    search_syntax(true)
    expandable(
      true,
      when_proc: ->(u) { u.status != "blocked" },
      data: ->(u) { { "bio" => u.bio, "email" => u.email } }
    )
  end

  def resource
    @scope || User.includes(:company)
  end

  def default_sort
    "name"
  end

  def search_attributes
    %w[name email status company.name]
  end

  def columns
    [
      InertiaTable::Columns::NumericColumn.make(:id, "ID", sortable: true, toggleable: false)
        .sticky
        .aggregate(:count, scope: :filtered),
      InertiaTable::Columns::TextColumn.make(:name, "Full Name", sortable: true, searchable: true)
        .editable
        .rules(required: true, max_length: 100),
      InertiaTable::Columns::TextColumn.make("company.name", "Company", sortable: true),
      InertiaTable::Columns::BadgeColumn.make(:status, sortable: true)
        .map_as({ "active" => "Active User", "pending" => "Awaiting Review", "blocked" => "Blocked" })
        .search_using_map
        .sort_using_priority(%w[active pending blocked])
        .variants({ "active" => { variant: :success }, "pending" => { variant: :warning }, "blocked" => { variant: :danger } }),
      InertiaTable::Columns::NumericColumn.make(:visit_count, "Visits", sortable: true)
        .aggregate(:sum, scope: :filtered)
        .editable_as_number
        .rules(min: 0),
      InertiaTable::Columns::BooleanColumn.make(:is_admin, "Admin", sortable: true),
      InertiaTable::Columns::DateColumn.make(:verified_on, "Verified", sortable: true),
      InertiaTable::Columns::ActionColumn.make
    ]
  end

  def filters
    [
      InertiaTable::Filters::TextFilter.make(:name),
      InertiaTable::Filters::SetFilter.make(:status, options: %w[active pending blocked]).search_key(:status),
      InertiaTable::Filters::NumericFilter.make(:visit_count).search_key(:visits),
      InertiaTable::Filters::BooleanFilter.make(:is_admin, "Admin").search_key(:admin),
      InertiaTable::Filters::DateFilter.make(:verified_on).nullable,
      InertiaTable::Filters::SetFilter.make("company.name", "Company")
        .options(lazy: true) { Company.order(:name).pluck(:name).map { |n| { value: n, label: n } } }
    ]
  end

  def actions
    [
      InertiaTable::Action.make("Edit", ->(u, url) { url.to("/users/#{u.id}/edit").modal }),
      InertiaTable::Action.make(
        "Deactivate",
        handle: ->(u, data) { u.update!(status: "blocked", bio: data["reason"].to_s) }
      )
        .as_bulk_action
        .as_danger_button
        .field(name: :reason, label: "Reason", type: :textarea)
        .confirm(title: "Deactivate", message: "Sure?")
    ]
  end

  def exports
    [
      InertiaTable::Export.make(key: :csv, label: "CSV Export", filename: "users.csv", format: :csv),
      InertiaTable::Export.make(key: :json, label: "JSON Export", filename: "users.json", format: :json)
    ]
  end

  def views
    @views ||= InertiaTable::Views.make(store: InertiaTable::MemoryViewsStore.new)
  end

  def data_attributes_for_record(record, _serialized)
    { "user-status" => record.status }
  end
end

RSpec.describe InertiaTable do
  let(:fixtures_dir) { File.expand_path("../../protocol/fixtures", __dir__) }

  before do
    @acme = Company.create!(name: "Acme Rail")
    @beta = Company.create!(name: "Beta Logistics")
    @ada = User.create!(name: "Ada Lovelace", email: "ada@example.com", status: "active", visit_count: 150, is_admin: true, verified_on: Date.new(2025, 1, 10), company: @acme, bio: "First coder")
    @grace = User.create!(name: "Grace Hopper", email: "grace@example.com", status: "pending", visit_count: 80, is_admin: false, verified_on: Date.new(2025, 6, 1), company: @beta, bio: "COBOL pioneer")
    @evil = User.create!(name: "=CMD('calc')", email: "evil@example.com", status: "blocked", visit_count: 10, is_admin: false, verified_on: nil, company: @acme, bio: "Blocked")
  end

  describe "Protocol fixture conformance" do
    it "parses all multi-table query fixtures identically to JS and Rust" do
      fixture = JSON.parse(File.read(File.join(fixtures_dir, "multi-table-query.json")))
      fixture["cases"].each do |c|
        state = InertiaTable::State.from_query_string(c["query"], table_name: c["tableName"])
        expect(state.to_h).to eq(c["expected"]), "Mismatch on case: #{c["name"]}"
      end
    end

    it "emits every required key from protocol/schema.json" do
      schema = JSON.parse(File.read(File.expand_path("../../protocol/schema.json", __dir__)))
      prop = DemoUsersTable.make.prop_name("users").to_inertia_prop(params: {}, user: @ada)

      schema["required"].each do |req_key|
        expect(prop).to have_key(req_key)
      end
      expect(prop["version"]).to eq(1)
    end
  end

  describe "QueryBuilder: search, power search, filters, relationship sorting, and aggregates" do
    it "filters by relationship, mapped search labels, and power search syntax" do
      prop = DemoUsersTable.make.to_inertia_prop(params: { "search" => "status:active,pending visits:>=100" })
      rows = inertia_table_rows(prop)
      expect(rows.map { |r| r["name"] }).to eq(["Ada Lovelace"])
      expect(inertia_table_aggregate(prop, :visit_count)["value"]).to eq(150)

      # Mapped label search: "Awaiting Review" matches status="pending"
      prop2 = DemoUsersTable.make.to_inertia_prop(params: { "search" => "Awaiting Review" })
      expect(inertia_table_rows(prop2).map { |r| r["name"] }).to eq(["Grace Hopper"])

      # Power search boolean shorthand is:admin
      prop3 = DemoUsersTable.make.to_inertia_prop(params: { "search" => "is:admin" })
      expect(inertia_table_rows(prop3).map { |r| r["name"] }).to eq(["Ada Lovelace"])
    end

    it "supports sort_using_priority and relationship dot-path sorting" do
      prop = DemoUsersTable.make.to_inertia_prop(params: { "sort" => "status" })
      expect(inertia_table_rows(prop).map { |r| r["status"] }).to eq(%w[active pending blocked])

      prop_desc = DemoUsersTable.make.to_inertia_prop(params: { "sort" => "-company.name,name" })
      expect(inertia_table_rows(prop_desc).first["name"]).to eq("Grace Hopper")
    end

    it "supports nullable filters (is_set / is_not_set)" do
      prop = DemoUsersTable.make.to_inertia_prop(params: {
        "filters" => { "verified_on" => { "clause" => "is_not_set" } }
      })
      expect(inertia_table_rows(prop).map { |r| r["name"] }).to eq(["=CMD('calc')"])
    end

    it "supports cursor pagination forward and backward" do
      table = DemoUsersTable.make.pagination(:cursor).per_page_options([2, 10]).default_per_page(2)
      page1 = table.to_inertia_prop(params: {})
      expect(inertia_table_rows(page1).length).to eq(2)
      expect(page1.dig("results", "nextCursor")).not_to be_nil

      page2 = table.to_inertia_prop(params: { "cursor" => page1.dig("results", "nextCursor") })
      expect(inertia_table_rows(page2).length).to eq(1)
      expect(page2.dig("results", "prevCursor")).not_to be_nil
    end
  end

  describe "Inline editing, bulk actions with exclusions, expandable rows, lazy options, views, and exports" do
    it "validates and saves inline edits" do
      table = DemoUsersTable.make
      bad = table.execute_inline_edit(row_key: @ada.id, attribute: "name", value: "")
      expect(bad[:ok]).to be(false)
      expect(bad[:status]).to eq(422)

      good = table.execute_inline_edit(row_key: @ada.id, attribute: "name", value: "Augusta Ada")
      expect(good[:ok]).to be(true)
      expect(@ada.reload.name).to eq("Augusta Ada")
    end

    it "runs bulk actions with select-all + excluded keys and action form data" do
      table = DemoUsersTable.make
      res = table.execute_action(
        action_key: "deactivate",
        selection: { "all" => true, "excluded" => [@ada.id] },
        data: { "reason" => "Audit sweep" }
      )
      expect(res[:ok]).to be(true)
      expect(@ada.reload.status).to eq("active")
      expect(@grace.reload.status).to eq("blocked")
      expect(@grace.bio).to eq("Audit sweep")
    end

    it "authorizes expandable rows and returns lazy filter options" do
      table = DemoUsersTable.make
      ok = table.execute_expand(row_key: @ada.id)
      expect(ok[:ok]).to be(true)
      expect(ok[:data]["bio"]).to eq("First coder")

      denied = table.execute_expand(row_key: @evil.id)
      expect(denied[:status]).to eq(403)

      opts = table.execute_lazy_filter_options(attribute: "company.name")
      expect(opts[:options].map { |o| o["value"] }).to eq(["Acme Rail", "Beta Logistics"])
    end

    it "protects CSV exports against formula injection by default" do
      table = DemoUsersTable.make
      result = table.execute_export(export_key: "csv")
      expect(result[:content_type]).to include("text/csv")
      expect(result[:data]).to include("'=CMD('calc')")
    end

    it "enforces user scoping and expiration in Signer" do
      signer = InertiaTable::Signer.new(secret: "test-secret", ttl: 60)
      token = signer.sign({ "table_class" => "DemoUsersTable", "user_id" => 1, "purpose" => "edit" })

      verified = signer.verify(token, expected_user_id: 1, expected_purpose: "edit")
      expect(verified["table_class"]).to eq("DemoUsersTable")

      expect {
        signer.verify(token, expected_user_id: 2, expected_purpose: "edit")
      }.to raise_error(InertiaTable::InvalidTokenError, /user mismatch/)

      expect {
        signer.verify("#{token}tampered", expected_user_id: 1)
      }.to raise_error(InertiaTable::InvalidTokenError, /Invalid signature/)
    end

    it "matches literal underscore and percent characters in SQLite LIKE search and text filters" do
      User.create!(name: "role_changed", email: "under@example.com", status: "active", company: @acme)
      User.create!(name: "roleXchanged", email: "wild@example.com", status: "active", company: @acme)

      prop = DemoUsersTable.make.to_inertia_prop(params: { "search" => "role_changed" })
      expect(prop["results"]["data"].map { |r| r["name"] }).to eq(["role_changed"])

      filtered = DemoUsersTable.make.to_inertia_prop(
        params: { "filters" => { "name" => { "clause" => "contains", "value" => "role_changed" } } }
      )
      expect(filtered["results"]["data"].map { |r| r["name"] }).to eq(["role_changed"])
    end
  end
end
