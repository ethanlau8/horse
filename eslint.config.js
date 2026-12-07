import js from "@eslint/js";
import tseslint from "typescript-eslint";
export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      globals: {
        indexedDB: "readonly",
        IDBKeyRange: "readonly",
        crypto: "readonly",
        document: "readonly",
        window: "readonly",
        console: "readonly",
        structuredClone: "readonly",
      },
    },
  },
);
