import {
  InvalidBase44Credentials,
  restoreBase44Session,
  signInBase44,
} from '../../data/base44Source';
import type { AuthGateway } from './authGateway';

export const base44AuthGateway: AuthGateway = {
  async restoreSession() {
    return Boolean(await restoreBase44Session());
  },

  async signIn(email, password) {
    try {
      await signInBase44(email, password);
      return 'signed-in';
    } catch (error) {
      if (error instanceof InvalidBase44Credentials)
        return 'invalid-credentials';
      throw error;
    }
  },
};
