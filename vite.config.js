import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Standard Vite + React. `npm run build` outputs static files to dist/.
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173 }, // host:true lets phones on your LAN reach the dev server
});
