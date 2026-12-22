const js = require("@eslint/js");
const ts = require("@typescript-eslint/eslint-plugin");
const prettierConfig = require("eslint-config-prettier");
const prettier = require("eslint-plugin-prettier");

module.exports = [
  { ignores: ["dist", "coverage", "node_modules"] },
  { linterOptions: { reportUnusedDisableDirectives: "off" } },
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
      // Signatures of routes and controllers keep the parameters of their contract
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          args: "none",
          caughtErrors: "none",
          ignoreRestSiblings: true,
          varsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
        },
      ],
      // Fastify plugins are loaded with require
      "@typescript-eslint/no-require-imports": "off",
      // TypeScript already checks it, and knows the globals of Node and Jest
      "no-undef": "off",
    },
  },
];
