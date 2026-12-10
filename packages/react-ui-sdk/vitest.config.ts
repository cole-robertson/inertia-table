import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: false,
    server: {
      deps: {
        inline: ["inertia-table-react"],
      },
    },
  },
})
