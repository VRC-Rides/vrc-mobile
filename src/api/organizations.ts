import { apiGet } from "@/api/client";

export interface Organization {
  id: number;
  name: string;
  is_verified: boolean;
  created_at: string;
}

interface Paginated<T> {
  results?: T[];
}

export async function listMyOrganizations(): Promise<Organization[]> {
  const res = await apiGet<Organization[] | Paginated<Organization>>("/api/organizations/");
  return Array.isArray(res) ? res : (res.results ?? []);
}
