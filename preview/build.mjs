// Membangun pratinjau statis satu berkas (mode demo, data fiktif) untuk Artifact.
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "preview/dist");
mkdirSync(out, { recursive: true });
await build({
  entryPoints: [path.join(root, "preview/entry.tsx")],
  bundle: true, minify: true, format: "iife", target: "es2020", jsx: "automatic",
  outfile: path.join(out, "app.js"), logLevel: "warning",
  alias: { "next/link": path.join(root, "preview/shims/next-link.tsx"), "next/navigation": path.join(root, "preview/shims/next-navigation.ts"), "@": root },
  define: { "process.env.NEXT_PUBLIC_DATA_MODE": '"demo"', "process.env.NEXT_PUBLIC_SUPABASE_URL": '""', "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": '""', "process.env.NODE_ENV": '"production"' },
  external: ["@supabase/*", "@anthropic-ai/sdk", "next/headers", "next/server"],
  loader: { ".css": "empty" },
});
execSync(`npx tailwindcss -c tailwind.config.ts -i app/globals.css -o ${out}/app.css --minify --content "./app/**/*.tsx,./components/**/*.tsx,./lib/**/*.ts,./lib/**/*.tsx,./preview/**/*.tsx"`, { cwd: root, stdio: "inherit" });
const js = readFileSync(path.join(out, "app.js"), "utf8").replace(/<\/script/gi, "<\\/script");
const css = readFileSync(path.join(out, "app.css"), "utf8");
const html = `<title>SIBIKA Demo</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
<style>:root{--font-sans:"Inter",ui-sans-serif,system-ui,sans-serif}${css}</style>
<script>try{var t=localStorage.getItem("sibika-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}</script>
<div id="root" class="font-sans"></div>
<script>${js}</script>
`;
writeFileSync(path.join(out, "sibika-demo.html"), html);
console.log("ukuran", (html.length / 1024 / 1024).toFixed(2), "MB");
