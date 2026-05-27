/** Role values match accounts.User.Role on the backend. */
export type UserRole = "admin" | "customer" | "host_staff";

export interface UserMe {
  id: string;
  email: string;
  role: UserRole;
  country: string;
  organizations: Array<{
    organization_id: number;
    organization_name: string;
    member_role: string;
  }>;
}

export interface VehicleImage {
  id: number;
  url: string;
  position: number;
}

export interface Vehicle {
  id: number;
  name: string;
  category: string;
  city: string;
  state: string;
  capacity: number;
  is_active: boolean;
  organization: number | null;
  images?: VehicleImage[];
}

export interface Package {
  id: number;
  name: string;
  description: string;
  duration_minutes: number;
  base_price: string;
  is_active: boolean;
}

export type BookingStatus = "created" | "confirmed" | "cancelled" | "completed";

export interface Booking {
  id: number;
  user: string;
  package: number;
  vehicle: number;
  start_at: string;
  end_at: string;
  status: BookingStatus;
  total_amount: string;
  created_at: string;
  user_email?: string | null;
  city?: string | null;
}

export type PaymentGateway = "stripe" | "razorpay";
export type PaymentStatus =
  | "pending"
  | "succeeded"
  | "success"
  | "failed"
  | "refunded";

/** Transient gateway data returned from POST /api/payments/. Never present on list/retrieve. */
export interface PaymentProviderData {
  gateway: PaymentGateway;
  transaction_id: string;
  // Stripe-only:
  client_secret?: string;
  publishable_key?: string;
  // Razorpay-only:
  order_id?: string;
  key_id?: string;
  amount?: number;
  currency?: string;
}

export interface Payment {
  id: number;
  booking: number;
  amount: string;
  currency: string;
  status: PaymentStatus;
  gateway?: PaymentGateway;
  transaction_id?: string;
  created_at: string;
  updated_at: string;
  provider_data?: PaymentProviderData | null;
}

export interface ApiErrorShape {
  status: number;
  message: string;
  details?: unknown;
}

export interface AvailableSlot {
  start_date: string;
  end_date: string;
}
