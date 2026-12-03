import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useConnectivity } from '../src/features/states/useConnectivity';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { configure: jest.fn(), refresh: jest.fn() },
  useNetInfo: jest.fn(),
}));

test('shows offline status only for a confirmed disconnection and returns the result of Retry', async () => {
  const network = jest.mocked(useNetInfo);
  const refresh = jest.mocked(NetInfo.refresh);
  let tree: ReactTestRenderer | undefined;
  let status: ReturnType<typeof useConnectivity> | undefined;
  function Probe() {
    status = useConnectivity();
    return null;
  }

  network.mockReturnValue({
    type: 'unknown',
    isConnected: null,
    isInternetReachable: null,
    details: null,
  } as ReturnType<typeof useNetInfo>);
  await act(async () => {
    tree = create(<Probe />);
  });
  expect(status?.offline).toBe(false);

  const disconnected = {
    type: 'none',
    isConnected: false,
    isInternetReachable: false,
    details: null,
  } as const;
  network.mockReturnValue(disconnected as ReturnType<typeof useNetInfo>);
  await act(async () => tree?.update(<Probe />));
  expect(status?.offline).toBe(true);

  refresh.mockResolvedValue({
    type: 'unknown',
    isConnected: true,
    isInternetReachable: null,
    details: null,
  } as Awaited<ReturnType<typeof NetInfo.refresh>>);
  await act(async () => {
    expect(await status?.refresh()).toBe(true);
  });
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(status?.checking).toBe(false);
  await act(async () => tree?.unmount());
});
