import { defineConfig } from "vite";
import honox from "honox/vite";

export default defineConfig({
  cacheDir: "node_modules/.vite",
  esbuild: {
    jsx: "automatic",
    jsxImportSource: "hono/jsx",
  },
  plugins: [honox()],
  ssr: {
    external: ["ts-morph"],
  },
});
