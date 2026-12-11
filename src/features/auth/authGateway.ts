export type AuthMember = {
  id?: string;
  firstName?: string;
  fullName?: string;
  email?: string;
};
export type SignInResult =
  | { status: 'signed-in'; member: AuthMember }
  | { status: 'invalid-credentials' }
  | { status: 'request-error'; message: string };

export interface AuthGateway {
  restoreSession(): Promise<AuthMember | null>;
  signIn(email: string, password: string): Promise<SignInResult>;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
