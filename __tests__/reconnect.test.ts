import { watchConnection } from '../src/player/reconnect';
import { resumeAfterError } from '../src/player/cataloguePlayback';

let report: (state: { isConnected: boolean | null }) => void;
jest.mock('../src/netInfo', () => ({
  __esModule: true,
  default: { addEventListener: jest.fn() },
}));
jest.mock('../src/player/cataloguePlayback', () => ({
  resumeAfterError: jest.fn(),
}));
const resumed = resumeAfterError as jest.Mock;

beforeEach(() => {
  jest.useFakeTimers();
  resumed.mockReset().mockResolvedValue(true);
  require('../src/netInfo').default.addEventListener.mockImplementation(
    (listener: typeof report) => {
      report = listener;
      return () => {};
    },
  );
  watchConnection();
});
afterEach(() => jest.useRealTimers());

const online = () => report({ isConnected: true });
const offline = () => report({ isConnected: false });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);

test('resumes once when the connection returns', async () => {
  online();
  await pass(30_000);
  expect(resumed).not.toHaveBeenCalled();
  offline();
  await pass(100_000);
  online();
  online();
  await pass(60_000);
  expect(resumed).toHaveBeenCalledTimes(1);
});

test('tries again only once', async () => {
  resumed.mockRejectedValue(new Error('Network request failed'));
  offline();
  online();
  await pass(120_000);
  expect(resumed).toHaveBeenCalledTimes(2);
});

test('waits when the connection drops again', async () => {
  offline();
  online();
  offline();
  await pass(60_000);
  expect(resumed).not.toHaveBeenCalled();
});

test('leaves the music off after a long outage', async () => {
  offline();
  await pass(11 * 60_000);
  online();
  await pass(60_000);
  expect(resumed).not.toHaveBeenCalled();
});
