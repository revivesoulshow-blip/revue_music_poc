export type SignInResult = 'signed-in' | 'invalid-credentials';

export interface AuthGateway {
  restoreSession(): Promise<boolean>;
  signIn(email: string, password: string): Promise<SignInResult>;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
