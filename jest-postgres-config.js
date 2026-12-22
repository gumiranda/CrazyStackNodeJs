/** The acceptance tests again, on a real PostgreSQL: `yarn test:postgres`. */
const config = require("./jest-external-config");
config.testMatch = ["**/acceptance/**.test.ts"];
config.setupFiles = [...config.setupFiles, "<rootDir>/jest-postgres-env.js"];
// Every file starts by recreating the schema of the same database
config.maxWorkers = 1;
module.exports = config;
