import {
  Base44SignInError,
  InvalidBase44Credentials,
  restoreBase44Session,
  signInBase44,
  type Base44User,
} from '../../data/base44Source';
import type { AuthGateway, AuthMember } from './authGateway';

function toMember(user: Base44User): AuthMember {
  const fullName =
    typeof user.full_name === 'string' ? user.full_name.trim() : undefined;
  const firstName = fullName?.split(/\s+/, 1)[0];
  return { id: user.id, firstName, fullName, email: user.email };
}

export const base44AuthGateway: AuthGateway = {
  async restoreSession() {
    const user = await restoreBase44Session();
    return user ? toMember(user) : null;
  },

  async signIn(email, password) {
    try {
      const user = await signInBase44(email, password);
      return { status: 'signed-in', member: toMember(user) };
    } catch (error) {
      if (error instanceof InvalidBase44Credentials)
        return { status: 'invalid-credentials' };
      if (error instanceof Base44SignInError)
        return { status: 'request-error', message: error.message };
      throw error;
    }
  },
};
