import inertia from "@inertiajs/vite"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import laravel from "laravel-vite-plugin"
import { defineConfig } from "vite-plus"

export default defineConfig({
  plugins: [
    laravel({
      input: "resources/js/app.tsx",
      refresh: ["resources/views/**"],
      detectTls: false,
    }),
    inertia(),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": "/resources/js",
    },
  },
  server: {
    host: "127.0.0.1",
    watch: { ignored: ["**/storage/**", "**/target/**"] },
  },
})
