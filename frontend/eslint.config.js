// ESLint for the React screens (D115). The legacy browser scripts keep the root config.
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  { ignores: ["src/api/schema.d.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  // The rules of hooks plus the React Compiler's own checks: code the compiler
  // cannot memoise safely is reported here instead of silently left as it is.
  reactHooks.configs.flat["recommended-latest"],
);
