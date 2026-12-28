/** Passwords, email verification, account deletion, data export, notification settings, push devices. */
import { apiGet, apiPatch, apiPost } from "@/api/client";
import { setTokens } from "@/auth/storage";

export interface Detail {
  detail: string;
}

/** Always answers the same neutral message, whether or not the email exists. */
export const forgotPassword = (email: string) =>
  apiPost<Detail>("/api/auth/password/forgot/", { email }, { noAuth: true });

/** Set a new password from the emailed link (uid and token come from the link). */
export const resetPassword = (uid: string, token: string, newPassword: string) =>
  apiPost<Detail>("/api/auth/password/reset/", { uid, token, new_password: newPassword }, { noAuth: true });

/**
 * Change the password. The API signs out every other session and returns fresh
 * tokens for this one: store them so this device stays logged in.
 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<Detail> {
  const res = await apiPost<Detail & { access?: string; refresh?: string }>("/api/auth/password/change/", {
    current_password: currentPassword,
    new_password: newPassword,
  });
  if (res.access && res.refresh) await setTokens(res.access, res.refresh);
  return res;
}

export const resendVerification = () =>
  apiPost<Detail & { already_verified?: boolean }>("/api/auth/email/resend/", {});

export interface Blocker {
  code: string;
  message: string;
}
export interface DeletionCheck {
  can_delete: boolean;
  blockers: Blocker[];
}
export const deletionCheck = () => apiGet<DeletionCheck>("/api/account/deletion-check/");
export const deleteAccount = (password: string) =>
  apiPost<Detail>("/api/account/delete/", { password, confirm: "DELETE" });
export const exportMyData = () => apiGet<unknown>("/api/account/export/");

export interface NotificationSettings {
  push_booking_requests: boolean;
  push_booking_updates: boolean;
  push_messages: boolean;
  push_offers: boolean;
  push_trip_reminders: boolean;
}
export const notificationSettings = {
  get: () => apiGet<NotificationSettings>("/api/account/notification-settings/"),
  update: (patch: Partial<NotificationSettings>) =>
    apiPatch<NotificationSettings>("/api/account/notification-settings/", patch),
};

export const pushDevices = {
  register: (token: string, platform: "ios" | "android") =>
    apiPost<{ token: string; platform: string }>("/api/push/devices/", { token, platform }),
  remove: (token: string) => apiPost<void>("/api/push/devices/remove/", { token }),
};

/** Phone and country are asked only when a booking or listing needs them. */
export const updateProfile = (body: { phone_number?: string; country?: "US" | "CA"; first_name?: string; last_name?: string }) =>
  apiPatch<unknown>("/api/users/me/", body);
