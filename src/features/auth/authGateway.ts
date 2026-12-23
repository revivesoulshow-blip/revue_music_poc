export type AuthMember = {
  id?: string;
  firstName?: string;
  fullName?: string;
  email?: string;
  // When the account was created, as the server sent it.
  joined?: string;
  photoUrl?: string;
};
export type SignInResult =
  | { status: 'signed-in'; member: AuthMember }
  | { status: 'invalid-credentials' }
  | { status: 'unverified-email' }
  | { status: 'request-error'; message: string };

export type ResetResult =
  | { status: 'sent' }
  | { status: 'request-error'; message: string };

export type VerifyResult =
  | { status: 'verified' }
  | { status: 'invalid-code' }
  | { status: 'request-error'; message: string };

export interface AuthGateway {
  restoreSession(): Promise<AuthMember | null>;
  signIn(email: string, password: string): Promise<SignInResult>;
  requestPasswordReset(email: string): Promise<ResetResult>;
  verifyEmail(email: string, code: string): Promise<VerifyResult>;
  resendCode(email: string): Promise<ResetResult>;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
