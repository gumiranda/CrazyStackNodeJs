// Some specs write local dates. The rules of the agenda do not depend on it: run them with
// `TZ=Asia/Tokyo yarn test:spec helpers/date appointment` to check.
process.env.TZ ??= "America/Sao_Paulo";

module.exports = {
  bail: 1,
  clearMocks: true,
  collectCoverage: true,
  setupFiles: ["<rootDir>/jest-isolated-env.js"],
  roots: ["<rootDir>/src"],
  collectCoverageFrom: [
    "<rootDir>/src/**/*.ts",
    "!**/test/**",
    "!**/index.ts",
    "!**/*test.ts",
    "!**/*spec.ts",
    "!**/*specdb.ts",
  ],
  preset: "@shelf/jest-mongodb",
  coverageDirectory: "coverage",
  testEnvironment: "node",
  transform: {
    ".+\\.ts$": "ts-jest",
    // cookie (used by fastify.inject) is only published as ESM
    "node_modules/cookie/.+\\.js$": [
      "ts-jest",
      {
        isolatedModules: true,
        tsconfig: { allowJs: true, module: "commonjs", target: "es2021" },
      },
    ],
  },
  transformIgnorePatterns: ["/node_modules/(?!cookie/)"],
  moduleNameMapper: {
    "@/(.*)": "<rootDir>/src/$1",
  },
};
