import { readFile, mkdir } from "node:fs/promises";
import * as esbuild from "esbuild";

const cssInject = {
  name: "css-inject",
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, async (args) => {
      const css = await readFile(args.path, "utf8");
      return {
        contents: `if (typeof document !== "undefined") { const style = document.createElement("style"); style.textContent = ${JSON.stringify(css)}; document.head.appendChild(style); }`,
        loader: "js",
      };
    });
  },
};

await mkdir("public/sandbox", { recursive: true });

const shared = {
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2022"],
  minify: true,
  legalComments: "none",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [cssInject],
};

await esbuild.build({
  ...shared,
  entryPoints: ["sandbox/scene-entry.ts"],
  outfile: "public/sandbox/scene.js",
});

await esbuild.build({
  ...shared,
  entryPoints: ["sandbox/mermaid-entry.ts"],
  outfile: "public/sandbox/mermaid.js",
});
