export type AuthMember = { firstName?: string };
export type SignInResult =
  | { status: 'signed-in'; member: AuthMember }
  | { status: 'invalid-credentials' };

export interface AuthGateway {
  restoreSession(): Promise<AuthMember | null>;
  signIn(email: string, password: string): Promise<SignInResult>;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
