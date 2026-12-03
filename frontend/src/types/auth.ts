export type Role = "member" | "keeper" | "admin";

export interface User {
  id: number;
  username: string;
  full_name: string;
  role: Role;
}
