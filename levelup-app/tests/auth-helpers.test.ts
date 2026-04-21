import { describe, expect, it, vi } from "vitest";

const authMock = vi.fn();
const redirectMock = vi.fn((location: string) => {
  throw new Error(`REDIRECT:${location}`);
});
const mockPrisma = {
  user: {
    findUnique: vi.fn(),
  },
};

vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));

describe("auth helpers", () => {
  it("requires a logged in user", async () => {
    authMock.mockResolvedValueOnce(null);
    const mod = await import("@/lib/auth-helpers");

    await expect(mod.requireUser()).rejects.toThrow("REDIRECT:/login");
  });

  it("returns the session user when authenticated", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "user-1", email: "person@example.com" } });
    const mod = await import("@/lib/auth-helpers");

    await expect(mod.requireUser()).resolves.toEqual({ id: "user-1", email: "person@example.com" });
  });

  it("loads the current user record and redirects if missing", async () => {
    authMock.mockResolvedValue({ user: { id: "user-1" } });
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    const mod = await import("@/lib/auth-helpers");

    await expect(mod.getCurrentUserRecord()).rejects.toThrow("REDIRECT:/login");

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "user-1", isAdmin: false, directReports: [] });
    await expect(mod.getCurrentUserRecord()).resolves.toEqual({ id: "user-1", isAdmin: false, directReports: [] });
  });

  it("enforces admin access", async () => {
    authMock.mockResolvedValue({ user: { id: "user-1" } });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "user-1", isAdmin: false, directReports: [] });
    const mod = await import("@/lib/auth-helpers");

    await expect(mod.requireAdmin()).rejects.toThrow("REDIRECT:/dashboard");

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "user-1", isAdmin: true, directReports: [] });
    await expect(mod.requireAdmin()).resolves.toEqual({ id: "user-1", isAdmin: true, directReports: [] });
  });

  it("enforces manager access but allows admins", async () => {
    authMock.mockResolvedValue({ user: { id: "user-1" } });
    const mod = await import("@/lib/auth-helpers");

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "user-1", isAdmin: false, directReports: [] });
    await expect(mod.requireManager()).rejects.toThrow("REDIRECT:/dashboard");

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "user-1", isAdmin: false, directReports: [{ id: "report-1" }] });
    await expect(mod.requireManager()).resolves.toEqual({ id: "user-1", isAdmin: false, directReports: [{ id: "report-1" }] });

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "user-1", isAdmin: true, directReports: [] });
    await expect(mod.requireManager()).resolves.toEqual({ id: "user-1", isAdmin: true, directReports: [] });
  });
});
