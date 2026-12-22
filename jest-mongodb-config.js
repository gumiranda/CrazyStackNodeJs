// One in-memory replica set (transactions need it) for the whole run.
// jest-isolated-env.js gives each test file its own database inside it.
module.exports = {
  mongodbMemoryServerOptions: {
    binary: { version: "7.0.24", skipMD5: true },
    instance: {},
    replSet: { count: 1, storageEngine: "wiredTiger" },
  },
  useSharedDBForAllJestWorkers: true,
};
