import type { StaffRole } from "../types";

export interface StaffAccount {
  email: string;
  password: string;
  name: string;
  role: StaffRole;
}

// Local accounts for evaluating the workspace. A deployed system signs in against the server.
export const staffAccounts: StaffAccount[] = [
  {
    email: "kamau@ulinzi.example",
    password: "Ulinzi#2026",
    name: "Officer Kamau",
    role: "Review officer",
  },
  {
    email: "njeri@ulinzi.example",
    password: "Ulinzi#2026",
    name: "Supervisor Njeri",
    role: "Supervisor",
  },
  {
    email: "otieno@ulinzi.example",
    password: "Ulinzi#2026",
    name: "Admin Otieno",
    role: "Administrator",
  },
  {
    email: "hassan@ulinzi.example",
    password: "Ulinzi#2026",
    name: "Auditor Hassan",
    role: "Read-only auditor",
  },
];
