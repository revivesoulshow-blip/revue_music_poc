import { invokeBase44Function } from './base44Source';

// getSubscriptionStatus is for display only (handoff 02, section 3). Access
// always comes from is_premium on the member record, never from this answer.
//
// The app shows no prices, renewal dates or cancel controls, so the only thing
// taken from it is the message RSM wants members to see when billing could not
// be confirmed or is handled by an app store.

type SubscriptionStatus = {
  resolution?: unknown;
  billingUnverified?: unknown;
  providerManaged?: unknown;
  message?: unknown;
};

export type BillingNotice = {
  message: string;
  // Billing could not be confirmed, so the member may need RSM's help.
  contactSupport: boolean;
};

export async function fetchBillingNotice(): Promise<BillingNotice | undefined> {
  const status = await invokeBase44Function<SubscriptionStatus>(
    'getSubscriptionStatus',
  );
  const unconfirmed =
    status.billingUnverified === true ||
    status.resolution === 'manual' ||
    status.resolution === 'unverifiable';
  const storeManaged =
    status.providerManaged === true || status.resolution === 'provider_managed';
  if (!unconfirmed && !storeManaged) return undefined;

  const message =
    typeof status.message === 'string' ? status.message.trim() : '';
  return {
    message:
      message ||
      (unconfirmed
        ? 'We couldn’t confirm your billing details.'
        : 'Your membership is managed by the app store you joined through.'),
    contactSupport: unconfirmed,
  };
}
