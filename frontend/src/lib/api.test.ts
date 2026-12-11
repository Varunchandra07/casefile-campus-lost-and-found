import { describe, expect, it } from "vitest";
import { parseApiError } from "./api";

describe("parseApiError", () => {
  it("prefers the API error envelope message", () => {
    expect(parseApiError({ error: { message: "Try again." } }, "Fallback"))
      .toBe("Try again.");
  });

  it("supports FastAPI detail responses", () => {
    expect(parseApiError({ detail: "Invalid report." }, "Fallback"))
      .toBe("Invalid report.");
  });

  it("uses the fallback for malformed payloads", () => {
    expect(parseApiError(null, "Request failed.")).toBe("Request failed.");
    expect(parseApiError({ error: { message: 42 } }, "Request failed."))
      .toBe("Request failed.");
  });
});
