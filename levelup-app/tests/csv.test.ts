import { describe, expect, it } from "vitest";
import { csvEscape, toCsv } from "@/lib/csv";

describe("csv helpers", () => {
  it("escapes commas, quotes, and new lines", () => {
    expect(csvEscape('hello, "team"\nnext line')).toBe('"hello, ""team""\nnext line"');
  });

  it("creates a csv document from rows", () => {
    expect(
      toCsv([
        { name: "Alice", role: "admin" },
        { name: "Bob", role: "manager" },
      ]),
    ).toBe("name,role\nAlice,admin\nBob,manager");
  });

  it("returns empty string for no rows", () => {
    expect(toCsv([])).toBe("");
  });
});
