export function isAllowedEmail(email?: string | null): boolean {
  const allowed = (process.env.ALLOWED_EMAIL_DOMAIN ?? "").trim().toLowerCase();
  if (!allowed || !email) return false;
  return email.trim().toLowerCase().endsWith(`@${allowed}`);
}