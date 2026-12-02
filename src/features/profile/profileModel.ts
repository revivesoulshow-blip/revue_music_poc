import type { AuthMember } from '../auth/authGateway';

export type ProfilePage = 'overview' | 'membership' | 'details' | 'password';
export type MembershipState = 'premium' | 'standard' | 'unknown';

export const previewMember: AuthMember = {
  firstName: 'Grace',
  fullName: 'Grace Mitchell',
  email: 'grace.m@example.com',
};

export function memberName(member: AuthMember) {
  return member.fullName?.trim() || member.firstName?.trim() || 'Listener';
}

export function memberInitials(member: AuthMember) {
  const names = memberName(member).split(/\s+/);
  return Array.from(
    names.length > 1 ? [names[0], names[names.length - 1]] : names,
    word => Array.from(word)[0],
  )
    .join('')
    .toLocaleUpperCase();
}

export function passwordIssue(
  current: string,
  next: string,
  confirmation: string,
) {
  if (!current) return 'Enter your current password.';
  if (next.length < 8) return 'Use at least 8 characters.';
  if (current === next) return 'Choose a different password.';
  if (next !== confirmation) return 'The new passwords must match.';
  return undefined;
}
