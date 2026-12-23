import AsyncStorage from '@react-native-async-storage/async-storage';
import { FEATURES } from '../config';
import { sessionLog } from '../player/sessionLog';
import {
  Base44HttpError,
  Base44NetworkError,
  invokeBase44Function,
} from './base44Source';

// Deletion ends access at once and can't be undone (handoff 01, section 6). The
// server cancels billing first and deletes only once Stripe confirms. Anything
// but an explicit `deleted: true` means the account is still there, and the
// request is never repeated without the member asking again.

export class AccountNotDeleted extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountNotDeleted';
  }
}

function explain(error: unknown) {
  if (error instanceof Base44NetworkError)
    return 'We lost the connection before we got an answer, so we can’t tell if your account was deleted. Check your connection, then close and reopen the app.';
  if (error instanceof Base44HttpError && error.body?.deleted === false) {
    // RSM asks for these two to be told apart (decision D3).
    if (error.body.billing_canceled === true)
      return 'Your billing has stopped, but we couldn’t finish deleting your account. It still exists and needs our team to complete the deletion. Please contact support.';
    if (error.status === 502 || error.status === 403)
      return 'We couldn’t cancel or confirm your subscription, so nothing was deleted. Please contact support.';
  }
  return 'We couldn’t finish deleting your account. Please contact support.';
}

export async function deleteAccount() {
  if (!FEATURES.accountDeletion)
    throw new AccountNotDeleted(
      'Account deletion isn’t available in the app yet.',
    );
  try {
    const answer = await invokeBase44Function<{ deleted?: unknown }>(
      'deleteMyAccount',
      { confirm: true },
    );
    if (answer.deleted === true) return;
  } catch (error) {
    throw new AccountNotDeleted(explain(error));
  }
  throw new AccountNotDeleted(explain(undefined));
}

// What this phone remembers about what the member searched for and played.
export async function forgetMemberOnPhone() {
  sessionLog.reset();
  await AsyncStorage.removeItem('rsm.search.recents.v1');
}
