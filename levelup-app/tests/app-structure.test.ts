import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

function readText(relativePath: string) {
  return readFileSync(path.join(root, relativePath), "utf8");
}

describe("app structure sanity", () => {
  it("keeps critical route files in place", () => {
    const requiredFiles = [
      "src/app/login/page.tsx",
      "src/app/signup/page.tsx",
      "src/app/dashboard/page.tsx",
      "src/app/manager/page.tsx",
      "src/app/manager/employees/[id]/page.tsx",
      "src/app/admin/ladder/page.tsx",
      "src/app/admin/users/page.tsx",
      "src/app/admin/exports/page.tsx",
      "src/app/api/auth/[...nextauth]/route.ts",
      "src/app/api/files/[attachmentId]/route.ts",
      "src/auth.ts",
      "prisma/schema.prisma",
    ];

    for (const file of requiredFiles) {
      expect(existsSync(path.join(root, file)), `${file} should exist`).toBe(true);
    }
  });

  it("exposes sanity and test npm scripts", () => {
    const pkg = JSON.parse(readText("package.json")) as {
      scripts: Record<string, string>;
    };

    expect(pkg.scripts.test).toBeTruthy();
    expect(pkg.scripts.sanity).toBeTruthy();
    expect(pkg.scripts["test:run"]).toBeTruthy();
    expect(pkg.scripts["test:e2e"]).toBeTruthy();
  });

  it("documents docker quick start and demo accounts", () => {
    const readme = readText("README.md");

    expect(readme).toContain("Quick start with Docker Compose");
    expect(readme).toContain("admin@levelup.local");
    expect(readme).toContain("employee@levelup.local");
  });
});
