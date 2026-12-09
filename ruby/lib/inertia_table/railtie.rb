# frozen_string_literal: true

require "rails/railtie"

module InertiaTable
  class Railtie < Rails::Railtie
    initializer "inertia_table.routing" do
      ActiveSupport.on_load(:action_dispatch_routing_mapper) do
        include InertiaTable::Routing
      end
      if defined?(ActionDispatch::Routing::Mapper)
        ActionDispatch::Routing::Mapper.include(InertiaTable::Routing)
      end
    end

    initializer "inertia_table.controller" do
      ActiveSupport.on_load(:action_controller_base) do
        helper_method :inertia_table_prop if respond_to?(:helper_method)

        define_method(:inertia_table_prop) do |table, prop_name: nil, context: {}|
          table.prop_name(prop_name) if prop_name
          user = respond_to?(:current_user, true) ? current_user : (defined?(Current) && Current.respond_to?(:user) ? Current.user : nil)
          table.to_inertia_prop(request: request, user: user, context: context)
        end
      end
    end
  end
end
