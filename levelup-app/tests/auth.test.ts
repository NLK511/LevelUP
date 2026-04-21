import { beforeEach, describe, expect, it, vi } from "vitest";

const mockPrisma = {
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
};

const compareMock = vi.fn();
const nextAuthMock = vi.fn((config: unknown) => ({
  handlers: { GET: vi.fn(), POST: vi.fn() },
  signIn: vi.fn(),
  signOut: vi.fn(),
  auth: vi.fn(),
  config,
}));

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("bcryptjs", () => ({ default: { compare: compareMock } }));
vi.mock("next-auth", () => ({ default: nextAuthMock }));
vi.mock("next-auth/providers/credentials", () => ({
  default: (config: Record<string, unknown>) => ({ id: "credentials", ...config }),
}));
vi.mock("next-auth/providers/microsoft-entra-id", () => ({
  default: (config: Record<string, unknown>) => ({ id: "microsoft-entra-id", ...config }),
}));
vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: vi.fn(() => ({ adapter: true })) }));

describe("auth configuration", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("builds only the credentials provider when Microsoft env vars are absent", async () => {
    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_ID", "");
    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_SECRET", "");

    const mod = await import("@/auth");

    expect(mod.providers).toHaveLength(1);
    expect(nextAuthMock).toHaveBeenCalledWith(mod.authConfig);
  });

  it("adds the Microsoft provider when env vars are present", async () => {
    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_ID", "entra-id");
    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_SECRET", "entra-secret");
    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_ISSUER", "https://issuer.example.com");

    const mod = await import("@/auth");

    expect(mod.providers).toHaveLength(2);
    expect(mod.providers[1]).toMatchObject({
      id: "microsoft-entra-id",
      clientId: "entra-id",
      clientSecret: "entra-secret",
      issuer: "https://issuer.example.com",
    });
  });

  it("authorizes active users with valid credentials and lowercases the email", async () => {
    const mod = await import("@/auth");
    const authorize = mod.providers[0].authorize as (credentials: unknown) => Promise<unknown>;
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      name: "Person",
      passwordHash: "hashed",
      active: true,
    });
    compareMock.mockResolvedValue(true);

    const result = await authorize({ email: "PERSON@EXAMPLE.COM", password: "password123" });

    expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({ where: { email: "person@example.com" } });
    expect(result).toEqual({ id: "user-1", email: "person@example.com", name: "Person" });
  });

  it("rejects invalid, missing, or inactive credentials", async () => {
    const mod = await import("@/auth");
    const authorize = mod.providers[0].authorize as (credentials: unknown) => Promise<unknown>;

    await expect(authorize({ email: "bad", password: "short" })).resolves.toBeNull();

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      passwordHash: "hashed",
      active: false,
    });
    compareMock.mockResolvedValue(true);
    await expect(authorize({ email: "person@example.com", password: "password123" })).resolves.toBeNull();

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.com",
      passwordHash: "hashed",
      active: true,
    });
    compareMock.mockResolvedValue(false);
    await expect(authorize({ email: "person@example.com", password: "password123" })).resolves.toBeNull();
  });

  it("covers jwt, session, signIn and createUser callbacks", async () => {
    const mod = await import("@/auth");
    mockPrisma.user.findUnique
      .mockResolvedValueOnce({ id: "user-1", isAdmin: true, active: true })
      .mockResolvedValueOnce({ id: "user-2", active: false })
      .mockResolvedValueOnce({ id: "user-3", active: true });

    const jwtToken = await mod.authConfig.callbacks.jwt({ token: {}, user: { id: "user-1" } });
    expect(jwtToken).toMatchObject({ sub: "user-1", isAdmin: true });

    const unchangedToken = await mod.authConfig.callbacks.jwt({ token: { sub: "user-2", keep: true } });
    expect(unchangedToken).toEqual({ sub: "user-2", keep: true });

    const session = await mod.authConfig.callbacks.session({
      session: { user: {} },
      token: { sub: "user-1", isAdmin: true },
    });
    expect(session).toEqual({ user: { id: "user-1", isAdmin: true } });

    await expect(mod.authConfig.callbacks.signIn({ user: {} })).resolves.toBe(false);
    await expect(mod.authConfig.callbacks.signIn({ user: { email: "USER3@example.com" } })).resolves.toBe(true);

    await mod.authConfig.events.createUser({ user: { id: "user-9", email: "NEW@EXAMPLE.COM", name: null } });
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-9" },
      data: { email: "new@example.com", name: "NEW" },
    });
  });
});
