import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// After the build, writes sw.js with the list of built files to save for offline use.
function serviceWorker(): Plugin {
  return {
    name: "krikbuzz-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle).map((name) => `/${name}`);
      const files = [...new Set(["/", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png", ...built])];
      const template = readFileSync(new URL("./sw/sw.js", import.meta.url), "utf8");
      const version = createHash("sha1").update(template + files.join("|")).digest("hex").slice(0, 10);
      const source = template
        .replace("self.__FILES__", JSON.stringify(files))
        .replace("self.__VERSION__", JSON.stringify(version));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

export default defineConfig({ plugins: [react(), serviceWorker()] });
