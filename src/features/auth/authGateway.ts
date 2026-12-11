export type AuthMember = {
  id?: string;
  firstName?: string;
  fullName?: string;
  email?: string;
  // From the member record's is_premium. Undefined when it is not known yet.
  premium?: boolean;
};
export type SignInResult =
  | { status: 'signed-in'; member: AuthMember }
  | { status: 'invalid-credentials' }
  | { status: 'unverified-email' }
  | { status: 'request-error'; message: string };

export type ResetResult =
  | { status: 'sent' }
  | { status: 'request-error'; message: string };

export interface AuthGateway {
  restoreSession(): Promise<AuthMember | null>;
  signIn(email: string, password: string): Promise<SignInResult>;
  requestPasswordReset(email: string): Promise<ResetResult>;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
