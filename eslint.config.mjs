import js from "@eslint/js";
import next from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores([".data/**", ".next/**", "public/tinymce/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
  {
    files: ["**/*.{js,cjs,mjs}"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.{ts,tsx,mts}"],
    extends: [tseslint.configs.recommended, next.configs["core-web-vitals"], reactHooks.configs.flat.recommended],
  },
  {
    // These server-only views use the request time for dates and registration deadlines.
    files: [
      "app/quyen-quan-tri-admin/page.tsx",
      "app/quyen-quan-tri-admin/panels.tsx",
      "app/quyen-quan-tri-admin/thu-thu/page.tsx",
    ],
    rules: { "react-hooks/purity": "off" },
  },
);
