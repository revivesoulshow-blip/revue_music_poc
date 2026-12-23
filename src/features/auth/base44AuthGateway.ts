import {
  Base44RequestError,
  Base44SignInError,
  InvalidBase44Credentials,
  UnverifiedBase44Email,
  fetchMe,
  requestBase44PasswordReset,
  resendBase44Code,
  restoreBase44Session,
  signInBase44,
  verifyBase44Email,
  type Base44User,
} from '../../data/base44Source';
import { refreshMembership } from '../../data/membership';
import type { AuthGateway, AuthMember } from './authGateway';

export function toMember(user: Base44User): AuthMember {
  const fullName =
    typeof user.full_name === 'string' ? user.full_name.trim() : undefined;
  const firstName = fullName?.split(/\s+/, 1)[0];
  return {
    id: user.id,
    firstName,
    fullName,
    email: user.email,
    joined:
      typeof user.created_date === 'string' ? user.created_date : undefined,
    // Only a secure link is loaded.
    photoUrl:
      typeof user.avatar_url === 'string' && /^https:/i.test(user.avatar_url)
        ? user.avatar_url
        : undefined,
  };
}

const requestError = (error: unknown, fallback: string) => ({
  status: 'request-error' as const,
  message: error instanceof Base44RequestError ? error.message : fallback,
});

// Home normally opens with the membership already known. A slow answer does
// not hold the member up: the app shows it when it arrives.
const MEMBERSHIP_WAIT_MS = 1_500;
async function waitForMembership() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    refreshMembership().catch(() => {}),
    new Promise<void>(done => {
      timer = setTimeout(done, MEMBERSHIP_WAIT_MS);
    }),
  ]);
  clearTimeout(timer);
}

export const base44AuthGateway: AuthGateway & {
  refreshMember(): Promise<AuthMember>;
} = {
  async restoreSession() {
    const session = await restoreBase44Session();
    if (!session) return null;
    if (!session.offline) await waitForMembership();
    return toMember(session.user);
  },

  // Re-reads the member and the membership, for example when the app returns
  // to the foreground, so a change shows without signing in again.
  async refreshMember() {
    refreshMembership().catch(() => {});
    return toMember(await fetchMe());
  },

  async signIn(email, password) {
    try {
      const user = await signInBase44(email, password);
      await waitForMembership();
      return { status: 'signed-in', member: toMember(user) };
    } catch (error) {
      if (error instanceof InvalidBase44Credentials)
        return { status: 'invalid-credentials' };
      if (error instanceof UnverifiedBase44Email)
        return { status: 'unverified-email' };
      if (error instanceof Base44SignInError)
        return { status: 'request-error', message: error.message };
      throw error;
    }
  },

  async requestPasswordReset(email) {
    try {
      await requestBase44PasswordReset(email);
      return { status: 'sent' };
    } catch (error) {
      return requestError(
        error,
        'Could not send the reset email. Try again in a moment.',
      );
    }
  },

  async verifyEmail(email, code) {
    try {
      const accepted = await verifyBase44Email(email, code);
      return { status: accepted ? 'verified' : 'invalid-code' };
    } catch (error) {
      return requestError(
        error,
        'Could not check the code. Try again in a moment.',
      );
    }
  },

  async resendCode(email) {
    try {
      await resendBase44Code(email);
      return { status: 'sent' };
    } catch (error) {
      return requestError(
        error,
        'Could not send the code. Try again in a moment.',
      );
    }
  },
};
