import { readFile } from "node:fs/promises";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const sharePreviewPath = new URL("./src/share/share-preview.png", import.meta.url);

export default defineConfig({
  base: "/repo-wrapped/",
  plugins: [react()],
  build: {
    rollupOptions: {
      plugins: [
        {
          name: "share-preview-image",
          async generateBundle() {
            this.emitFile({
              type: "asset",
              fileName: "share-preview.png",
              source: await readFile(sharePreviewPath),
            });
          },
        },
      ],
    },
  },
});
