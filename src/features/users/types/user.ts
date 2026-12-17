import type { Role } from "@/domain/identity/roles";

export type UserStatus = "active" | "inactive";

export type UserRecord = {
  id: string;
  identifier: string;
  full_name: string;
  role: Role;
  status: UserStatus;
  must_change_password: boolean;
  created_at: string;
  updated_at: string;
};
