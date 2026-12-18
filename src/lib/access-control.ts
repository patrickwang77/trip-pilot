export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  const normalized = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) && normalized.length <= 254;
}

export function parseAdminEmails(raw?: string): string[] {
  if (!raw) return [];
  const parts = raw
    .split(/[\s,;]+/)
    .map((s) => normalizeEmail(s))
    .filter(Boolean);
  return Array.from(new Set(parts));
}

export function isAdminEmail(
  email: string | null | undefined,
  adminEmailsRaw = process.env.ADMIN_EMAILS
): boolean {
  if (!email) return false;
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  const admins = parseAdminEmails(adminEmailsRaw);
  return admins.includes(normalized);
}
