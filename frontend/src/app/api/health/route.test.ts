import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("web health route", () => {
  it("identifies the web service as healthy", async () => {
    const response = GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: "ok",
      service: "casefile-web",
    });
  });
});
