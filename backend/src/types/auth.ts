import "express-session";

export type Role = "member" | "keeper" | "admin";

export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  role: Role;
}

declare module "express-session" {
  interface SessionData {
    userId?: number;
  }
}
