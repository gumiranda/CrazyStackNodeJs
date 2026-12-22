const js = require("@eslint/js");
const ts = require("@typescript-eslint/eslint-plugin");
const prettierConfig = require("eslint-config-prettier");
const prettier = require("eslint-plugin-prettier");

module.exports = [
  { ignores: ["dist", "coverage", "node_modules"] },
  js.configs.recommended,
  ...ts.configs["flat/recommended"],
  prettierConfig,
  {
    files: ["**/*.ts"],
    plugins: { prettier },
    rules: {
      "prettier/prettier": "error",
      "@typescript-eslint/no-explicit-any": "off",
      semi: ["error", "always"],
      // TypeScript already checks it, and knows the globals of Node and Jest
      "no-undef": "off",
    },
  },
];
