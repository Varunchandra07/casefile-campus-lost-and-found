import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CaseFileCard } from "./case-file-card";

describe("CaseFileCard", () => {
  it("renders a safe report link and its visible status", () => {
    const markup = renderToStaticMarkup(
      <CaseFileCard
        file={{
          id: "case-42",
          number: "CASE-0042",
          title: "Black wireless headphones",
          type: "Case",
          category: "Electronics",
          zone: "Main Library",
          when: "Today",
          status: "Investigating",
          accent: "amber",
          icon: "🎧",
        }}
      />,
    );

    expect(markup).toContain('href="/cases/case-42"');
    expect(markup).toContain("Black wireless headphones");
    expect(markup).toContain("Investigating");
  });
});
