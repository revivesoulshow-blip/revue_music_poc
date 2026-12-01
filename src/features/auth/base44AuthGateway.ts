import {
  InvalidBase44Credentials,
  restoreBase44Session,
  signInBase44,
  type Base44User,
} from '../../data/base44Source';
import type { AuthGateway, AuthMember } from './authGateway';

function toMember(user: Base44User): AuthMember {
  const firstName = user.full_name?.trim().split(/\s+/, 1)[0];
  return { firstName };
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
      throw error;
    }
  },
};
