import js from "@eslint/js";
import tseslint from "typescript-eslint";
import astro from "eslint-plugin-astro";
import globals from "globals";

export default [
  { ignores: ["dist", ".astro", ".wrangler", "node_modules", "supabase/functions/submit-enquiry"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    files: ["astro.config.mjs", "scripts/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  { rules: { "@typescript-eslint/no-explicit-any": "warn" } },
];
