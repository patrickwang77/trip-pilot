import { describe, expect, it } from "vitest";
import {
  isAdminEmail,
  isValidEmailAddress,
  normalizeEmail,
  parseAdminEmails,
} from "@/lib/access-control";

describe("access-control helpers", () => {
  it("normalizes email addresses consistently", () => {
    expect(normalizeEmail("  User.Name@GMAIL.COM ")).toBe("user.name@gmail.com");
  });

  it("validates email addresses accurately", () => {
    expect(isValidEmailAddress("friend@gmail.com")).toBe(true);
    expect(isValidEmailAddress("  TEST+trip@example.co.jp ")).toBe(true);
    expect(isValidEmailAddress("not-an-email")).toBe(false);
    expect(isValidEmailAddress("a@b")).toBe(false);
  });

  it("parses ADMIN_EMAILS across delimiters and matches case-insensitively", () => {
    const raw = " Admin@Example.com, backup@gmail.com; third@domain.tw ";
    expect(parseAdminEmails(raw)).toEqual([
      "admin@example.com",
      "backup@gmail.com",
      "third@domain.tw",
    ]);
    expect(isAdminEmail("admin@example.com", raw)).toBe(true);
    expect(isAdminEmail("BACKUP@GMAIL.COM", raw)).toBe(true);
    expect(isAdminEmail("stranger@gmail.com", raw)).toBe(false);
    expect(isAdminEmail(null, raw)).toBe(false);
  });
});
