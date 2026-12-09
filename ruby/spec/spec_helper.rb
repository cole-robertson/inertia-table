# frozen_string_literal: true

require "active_record"
require "inertia_table"
require "inertia_table/rspec"

ActiveRecord::Base.establish_connection(adapter: "sqlite3", database: ":memory:")

ActiveRecord::Schema.define do
  create_table :companies, force: true do |t|
    t.string :name, null: false
  end

  create_table :users, force: true do |t|
    t.references :company
    t.string :name, null: false
    t.string :email, null: false
    t.string :status, null: false, default: "active"
    t.integer :visit_count, null: false, default: 0
    t.boolean :is_admin, null: false, default: false
    t.date :verified_on
    t.text :bio
  end
end

class Company < ActiveRecord::Base
  has_many :users
end

class User < ActiveRecord::Base
  belongs_to :company, optional: true
  validates :name, presence: true
end

RSpec.configure do |config|
  config.before(:each) do
    User.delete_all
    Company.delete_all
    InertiaTable.reset_configuration!
  end
end
