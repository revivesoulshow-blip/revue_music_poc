/* eslint-env jest */
// The tests exercise the whole app against a made-up server. readOnly.test.ts
// checks the switch itself.
require('./src/config').FEATURES.readOnly = false;

// Expected failures would fill the test output.
jest.mock('./src/devLog');

// Keeps the production-test evidence lines out of the test output.
jest.mock('./src/data/testCapture', () => ({
  ...jest.requireActual('./src/data/testCapture'),
  captureResponse: () => {},
}));
