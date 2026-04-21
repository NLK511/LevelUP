import { describe, expect, it, vi } from "vitest";

const authMock = vi.fn();
const readUploadMock = vi.fn();
const calculateEmployeeProgressMock = vi.fn();
const mockPrisma = {
  user: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  expectationItem: {
    findMany: vi.fn(),
  },
  evidence: {
    findMany: vi.fn(),
  },
  review: {
    findMany: vi.fn(),
  },
  evidenceAttachment: {
    findUnique: vi.fn(),
  },
};

vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/storage", () => ({ readUpload: readUploadMock }));
vi.mock("@/lib/progress", async () => {
  const actual = await vi.importActual<typeof import("@/lib/progress")>("@/lib/progress");
  return { ...actual, calculateEmployeeProgress: calculateEmployeeProgressMock };
});

describe("api routes", () => {
  it("exports CSV only for authenticated admins", async () => {
    const mod = await import("@/app/admin/exports/[type]/route");

    authMock.mockResolvedValueOnce(null);
    let response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ type: "users" }) });
    expect(response.status).toBe(401);

    authMock.mockResolvedValueOnce({ user: { id: "admin-1" } });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ isAdmin: false });
    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ type: "users" }) });
    expect(response.status).toBe(403);

    authMock.mockResolvedValueOnce({ user: { id: "admin-1" } });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ isAdmin: true });
    mockPrisma.user.findMany.mockResolvedValueOnce([
      {
        id: "user-1",
        name: "User",
        email: "user@example.com",
        isAdmin: false,
        manager: { email: "manager@example.com" },
        assignedPath: { name: "Data Engineer" },
        currentLevel: { name: "Engineer I" },
        targetLevel: { name: "Engineer II" },
        active: true,
        createdAt: new Date("2024-01-01T00:00:00.000Z"),
      },
    ]);

    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ type: "users" }) });
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toContain("user@example.com");
    expect(response.headers.get("content-disposition")).toBe("attachment; filename=users.csv");
  });

  it("covers all export types and not-found handling", async () => {
    const mod = await import("@/app/admin/exports/[type]/route");
    authMock.mockResolvedValue({ user: { id: "admin-1" } });
    mockPrisma.user.findUnique.mockResolvedValue({ isAdmin: true });

    mockPrisma.expectationItem.findMany.mockResolvedValueOnce([
      { id: "exp-1", level: { name: "L1" }, pillar: { name: "DEX" }, title: "T", description: "D", guidance: null, active: true, sortOrder: 1 },
    ]);
    let response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ type: "ladder" }) });
    await expect(response.text()).resolves.toContain("DEX");

    mockPrisma.evidence.findMany.mockResolvedValueOnce([
      {
        id: "e-1",
        employee: { email: "employee@example.com" },
        expectationItem: { title: "Expectation" },
        title: "Evidence",
        type: "TEXT",
        visibility: "SHARED",
        status: "DRAFT",
        attachments: [{ id: "a-1" }],
        createdAt: new Date("2024-01-01T00:00:00.000Z"),
        updatedAt: new Date("2024-01-02T00:00:00.000Z"),
      },
    ]);
    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ type: "evidence" }) });
    await expect(response.text()).resolves.toContain("attachmentCount");

    mockPrisma.review.findMany.mockResolvedValueOnce([
      {
        id: "r-1",
        reviewer: { email: "manager@example.com" },
        evidence: { id: "e-1", employee: { email: "employee@example.com" } },
        outcome: "VALIDATED",
        comment: "Looks good",
        createdAt: new Date("2024-01-03T00:00:00.000Z"),
      },
    ]);
    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ type: "reviews" }) });
    await expect(response.text()).resolves.toContain("Looks good");

    mockPrisma.user.findMany.mockResolvedValueOnce([
      { email: "employee@example.com", targetLevelId: "level-1", targetLevel: { name: "Engineer II" }, id: "employee-1" },
      { email: "skip@example.com", targetLevelId: null, targetLevel: null, id: "employee-2" },
    ]);
    mockPrisma.expectationItem.findMany.mockResolvedValueOnce([{ evidence: [] }]);
    calculateEmployeeProgressMock.mockReturnValueOnce({ coveragePercent: 10, validatedPercent: 20 });
    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ type: "progress" }) });
    await expect(response.text()).resolves.toContain("employee@example.com");

    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ type: "missing" }) });
    expect(response.status).toBe(404);
  });

  it("protects file downloads by owner, admin, or direct manager of shared evidence", async () => {
    const mod = await import("@/app/api/files/[attachmentId]/route");

    authMock.mockResolvedValueOnce(null);
    let response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ attachmentId: "a-1" }) });
    expect(response.status).toBe(401);

    authMock.mockResolvedValueOnce({ user: { id: "viewer-1" } });
    mockPrisma.evidenceAttachment.findUnique.mockResolvedValueOnce(null);
    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ attachmentId: "a-1" }) });
    expect(response.status).toBe(404);

    authMock.mockResolvedValueOnce({ user: { id: "viewer-1" } });
    mockPrisma.evidenceAttachment.findUnique.mockResolvedValueOnce({
      id: "a-1",
      fileName: "proof.txt",
      contentType: "text/plain",
      storageKey: "proof-key",
      evidence: {
        employeeId: "employee-1",
        visibility: "PRIVATE",
        employee: { managerId: "manager-1" },
      },
    });
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ attachmentId: "a-1" }) });
    expect(response.status).toBe(401);

    authMock.mockResolvedValueOnce({ user: { id: "viewer-1" } });
    mockPrisma.evidenceAttachment.findUnique.mockResolvedValueOnce({
      id: "a-1",
      fileName: "proof.txt",
      contentType: "text/plain",
      storageKey: "proof-key",
      evidence: {
        employeeId: "employee-1",
        visibility: "PRIVATE",
        employee: { managerId: "manager-1" },
      },
    });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "viewer-1", isAdmin: false });
    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ attachmentId: "a-1" }) });
    expect(response.status).toBe(403);

    authMock.mockResolvedValueOnce({ user: { id: "manager-1" } });
    mockPrisma.evidenceAttachment.findUnique.mockResolvedValueOnce({
      id: "a-1",
      fileName: "proof.txt",
      contentType: "text/plain",
      storageKey: "proof-key",
      evidence: {
        employeeId: "employee-1",
        visibility: "SHARED",
        employee: { managerId: "manager-1" },
      },
    });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "manager-1", isAdmin: false });
    readUploadMock.mockResolvedValueOnce(Buffer.from("hello"));
    response = await mod.GET(new Request("http://localhost"), { params: Promise.resolve({ attachmentId: "a-1" }) });
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe("hello");
  });
});
