/**
 * Who may do what in the Administration Centre. Pure (no database), so pages, services, tests and the browser share one table.
 * Roles are read from the database on every request; this file only says what each role is allowed.
 *
 * Names shown to people: ADMIN is the Academy Admin (full administration and the final approval before anything is published),
 * AUTHOR the Curriculum Manager, REVIEWER the Assessment Reviewer, SUPPORT_ADMIN the Support Admin, SYSTEM_OPERATOR the System
 * Operator. "Super Admin" and "Academy Admin" are one role by the owner's decision.
 */
export type Role = "LEARNER" | "ADMIN" | "AUTHOR" | "REVIEWER" | "SUPPORT_ADMIN" | "SYSTEM_OPERATOR";

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Academy Admin", AUTHOR: "Curriculum Manager", REVIEWER: "Assessment Reviewer", SUPPORT_ADMIN: "Support Admin", SYSTEM_OPERATOR: "System Operator", LEARNER: "Learner",
};
export const ROLE_SUMMARY: Record<Exclude<Role, "LEARNER">, string> = {
  ADMIN: "Everything: learners, staff and roles, curriculum, the AI centre, the audit log, and the final approval before a resource is published.",
  AUTHOR: "Proposes, submits and reviews learning resources. Cannot publish them.",
  REVIEWER: "Scores learner submissions, only in the departments assigned.",
  SUPPORT_ADMIN: "Learner support: the learner directory and suspending or restoring an account. Nothing else.",
  SYSTEM_OPERATOR: "Operations: the AI Assessment Centre and its provider check, and the audit log. Sees no learner details.",
};

export type Permission =
  | "admin.access" // may open the Administration Centre at all
  | "dashboard.view"
  | "learners.view"
  | "learners.suspend"
  | "staff.manage"
  | "curriculum.view"
  | "resources.write" // propose, submit and review resources
  | "resources.publish" // the final approval, and withdrawing a published resource
  | "links.verify"
  | "ai.view"
  | "ai.operate" // provider check and re-running a stopped job
  | "audit.view"
  | "reviews.queue";

const ALL: Permission[] = ["admin.access", "dashboard.view", "learners.view", "learners.suspend", "staff.manage", "curriculum.view", "resources.write", "resources.publish", "links.verify", "ai.view", "ai.operate", "audit.view", "reviews.queue"];

export const PERMISSIONS: Record<Role, readonly Permission[]> = {
  ADMIN: ALL,
  AUTHOR: ["admin.access", "curriculum.view", "resources.write", "links.verify"],
  SUPPORT_ADMIN: ["admin.access", "dashboard.view", "learners.view", "learners.suspend"],
  SYSTEM_OPERATOR: ["admin.access", "dashboard.view", "curriculum.view", "ai.view", "ai.operate", "audit.view"],
  REVIEWER: ["reviews.queue"],
  LEARNER: [],
};

export const can = (role: string | null | undefined, permission: Permission): boolean => !!role && ((PERMISSIONS as Record<string, readonly Permission[]>)[role] ?? []).includes(permission);

/** The roles an Academy Admin may assign in the Staff page. */
export const ASSIGNABLE_ROLES = ["AUTHOR", "REVIEWER", "SUPPORT_ADMIN", "SYSTEM_OPERATOR", "ADMIN", "LEARNER"] as const; // LEARNER means "remove the staff role"
