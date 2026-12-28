import { appEnvironment } from "@/components/TestBanner";
import { Notice } from "@/components/UI";

export const QA_NO_EMAIL_SIGNUP = "Test site: no emails are sent. New accounts are confirmed automatically.";
export const QA_NO_EMAIL_RESET =
  "Test site: no emails are sent, so a reset link will not arrive. Contact VRC Rides at vrcrides@gmail.com to reset your password.";
export const QA_NO_REAL_DOCUMENTS = "Test site. Please do not upload real documents.";

/** "staging" builds point at the QA test site (qa.vrcrides.com). */
export function isQaBuild(): boolean {
  return appEnvironment() === "staging";
}

/** A short notice shown only in the QA build. */
export function TestSiteNote({ children }: { children: string }): React.JSX.Element | null {
  if (!isQaBuild()) return null;
  return <Notice tone="warning">{children}</Notice>;
}
