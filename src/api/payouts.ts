import { apiGet, apiPost } from "@/api/client";

export interface OrgPayoutSettings {
  id: number;
  organization: number;
  stripe_account_id: string;
  stripe_charges_enabled: boolean;
  stripe_payouts_enabled: boolean;
  stripe_details_submitted: boolean;
  razorpay_account_id: string;
  preferred_currency: string;
  updated_at: string;
}

export interface ConnectOnboardingLink {
  url: string;
  expires_at: number | null;
  stripe_account_id: string;
}

export async function getOrgPayoutSettings(orgId: number): Promise<OrgPayoutSettings> {
  return apiGet<OrgPayoutSettings>(`/api/org-payouts/${orgId}/`);
}

export async function startStripeConnect(
  orgId: number,
  opts: { returnUrl: string; refreshUrl: string },
): Promise<ConnectOnboardingLink> {
  return apiPost<ConnectOnboardingLink>(`/api/org-payouts/${orgId}/connect_onboarding/`, {
    return_url: opts.returnUrl,
    refresh_url: opts.refreshUrl,
  });
}

export async function setRazorpayAccount(
  orgId: number,
  razorpayAccountId: string,
): Promise<OrgPayoutSettings> {
  return apiPost<OrgPayoutSettings>(`/api/org-payouts/${orgId}/razorpay_account/`, {
    razorpay_account_id: razorpayAccountId,
  });
}
