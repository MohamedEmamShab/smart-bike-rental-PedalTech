// Loaded before every test file (package.json -> jest.setupFilesAfterEnv).
// The unit and route tests run without a database. authenticate() asks the database
// whether the token's user is still active with the token's role, so here that check
// always answers "yes" and the route tests work as before.
// tests/auth.middleware.test.js sets it to "no" to test the 401 for changed accounts.
jest.mock('../../src/services/user.service', () => ({
  ...jest.requireActual('../../src/services/user.service'),
  isActiveWithRole: jest.fn(async () => true),
}));
