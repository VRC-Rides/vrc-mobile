/** One account rents, lists, sells and buys. Only "admin" is a role. */
export type UserRole = "admin" | "member";
export type Country = "US" | "CA";

export interface OrganizationMembership {
  organization_id: number;
  organization_name: string;
  is_verified: boolean;
  country: Country;
  member_role: "owner" | "manager" | "staff";
}

export interface UserMe {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  role: UserRole;
  is_admin: boolean;
  is_owner: boolean;
  country: Country;
  organizations: OrganizationMembership[];
  /** False until the emailed link is used. Gated actions return 403 email_not_verified. */
  email_verified?: boolean;
  /** Accounts from before verification existed keep access until this date. */
  email_verification_deadline?: string | null;
}
