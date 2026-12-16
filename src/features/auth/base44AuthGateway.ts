import {
  Base44RequestError,
  Base44SignInError,
  InvalidBase44Credentials,
  UnverifiedBase44Email,
  fetchMe,
  requestBase44PasswordReset,
  restoreBase44Session,
  signInBase44,
  type Base44User,
} from '../../data/base44Source';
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
    premium: user.is_premium === true,
    joined:
      typeof user.created_date === 'string' ? user.created_date : undefined,
    // Only a secure link is loaded.
    photoUrl:
      typeof user.avatar_url === 'string' && /^https:/i.test(user.avatar_url)
        ? user.avatar_url
        : undefined,
  };
}

export const base44AuthGateway: AuthGateway & {
  refreshMember(): Promise<AuthMember>;
} = {
  async restoreSession() {
    const session = await restoreBase44Session();
    return session ? toMember(session.user) : null;
  },

  // Re-reads the member, for example when the app returns to the foreground,
  // so a membership change shows without signing in again.
  async refreshMember() {
    return toMember(await fetchMe());
  },

  async signIn(email, password) {
    try {
      const user = await signInBase44(email, password);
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
      return {
        status: 'request-error',
        message:
          error instanceof Base44RequestError
            ? error.message
            : 'Could not send the reset email. Try again in a moment.',
      };
    }
  },
};
