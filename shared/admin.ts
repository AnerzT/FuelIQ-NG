export const ADMIN_EMAIL = "umar_anasty@ymail.com";

export function isAdminUser(user: { role: string; email: string }): boolean {
  return user.role === "admin" && user.email.trim().toLowerCase() === ADMIN_EMAIL;
}
