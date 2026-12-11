import { describe, expect, it } from "vitest";
import { isCollegeEmail } from "./firebase";

describe("isCollegeEmail", () => {
  it("accepts a verified address from the configured campus domain", () => {
    expect(isCollegeEmail("student@smru.in")).toBe(true);
    expect(isCollegeEmail(" Student@SMRU.IN ")).toBe(true);
  });

  it("rejects addresses outside the campus domain", () => {
    expect(isCollegeEmail("student@example.com")).toBe(false);
    expect(isCollegeEmail("student@sub.smru.in")).toBe(false);
    expect(isCollegeEmail("student@smru.in.example.com")).toBe(false);
  });

  it("rejects empty and malformed email addresses", () => {
    expect(isCollegeEmail("")).toBe(false);
    expect(isCollegeEmail(undefined)).toBe(false);
    expect(isCollegeEmail("student smru.in")).toBe(false);
    expect(isCollegeEmail("@smru.in")).toBe(false);
  });
});
