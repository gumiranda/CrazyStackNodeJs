/** Needs the services of docker-compose.test.yml: `yarn test:external`. */
const config = require("./jest.config");
config.testMatch = ["**/**.external.ts"];
config.setupFiles = [...config.setupFiles, "<rootDir>/jest-external-env.js"];
config.collectCoverage = false;
config.testTimeout = 120000;
module.exports = config;
