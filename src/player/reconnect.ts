import type { NetInfoState } from '@react-native-community/netinfo';
import NetInfo from '../netInfo';
import { devLog } from '../devLog';
import { resumeAfterError } from './cataloguePlayback';

// After a longer break the member has probably moved on, and music should not
// start by surprise.
const MAX_OUTAGE_MS = 10 * 60_000;
// The network can need a moment after the phone reports a connection.
const SETTLE_MS = 2_000;
const RETRY_MS = 5_000;

const wait = (ms: number) =>
  new Promise<void>(resolve => setTimeout(() => resolve(), ms));

// Continues music that stopped because the connection was lost. One retry at
// most, so a weak network does not cause a burst of requests (handoff 08).
export function watchConnection() {
  let offlineSince: number | undefined;
  let outage = 0;

  return NetInfo.addEventListener(async ({ isConnected }: NetInfoState) => {
    if (isConnected === false) {
      offlineSince = offlineSince ?? Date.now();
      outage += 1;
      return;
    }
    if (isConnected !== true || offlineSince === undefined) return;
    const lostFor = Date.now() - offlineSince;
    offlineSince = undefined;
    if (lostFor > MAX_OUTAGE_MS) return;

    const current = outage;
    for (const delay of [SETTLE_MS, RETRY_MS]) {
      await wait(delay);
      if (current !== outage) return;
      try {
        await resumeAfterError();
        return;
      } catch (error) {
        devLog(`Could not resume after reconnecting: ${error}`);
      }
    }
  });
}
