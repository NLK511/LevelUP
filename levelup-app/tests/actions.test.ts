import { EvidenceStatus, EvidenceType, EvidenceVisibility, Prisma, ReviewOutcome } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn((location: string) => {
  throw new Error(`REDIRECT:${location}`);
});
const revalidatePathMock = vi.fn();
const isRedirectErrorMock = vi.fn(() => false);
const signInMock = vi.fn();
const signOutMock = vi.fn();
const saveUploadMock = vi.fn();
const requireUserMock = vi.fn();
const getCurrentUserRecordMock = vi.fn();
const requireManagerMock = vi.fn();
const requireAdminMock = vi.fn();

const mockPrisma = {
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  evidence: {
    create: vi.fn(),
    updateMany: vi.fn(),
    findFirst: vi.fn(),
    deleteMany: vi.fn(),
    update: vi.fn(),
  },
  evidenceAttachment: {
    create: vi.fn(),
  },
  review: {
    create: vi.fn(),
  },
  careerPath: {
    create: vi.fn(),
  },
  level: {
    create: vi.fn(),
  },
  pathLevel: {
    upsert: vi.fn(),
    findFirst: vi.fn(),
  },
  pillar: {
    create: vi.fn(),
  },
  expectationItem: {
    create: vi.fn(),
  },
};

class MockAuthError extends Error {}

vi.mock("next-auth", () => ({ AuthError: MockAuthError }));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("next/dist/client/components/redirect-error", () => ({ isRedirectError: isRedirectErrorMock }));
vi.mock("@/auth", () => ({ signIn: signInMock, signOut: signOutMock }));
vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/auth-helpers", () => ({
  requireUser: requireUserMock,
  getCurrentUserRecord: getCurrentUserRecordMock,
  requireManager: requireManagerMock,
  requireAdmin: requireAdminMock,
}));
vi.mock("@/lib/storage", () => ({ saveUpload: saveUploadMock }));
vi.mock("bcryptjs", () => ({ default: { hash: vi.fn(async (value: string) => `hashed:${value}`) } }));

function formData(values: Record<string, string | File>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

describe("server actions", () => {
  it("handles login success, auth errors, and redirect passthrough", async () => {
    const mod = await import("@/app/actions");

    await mod.loginAction(formData({ email: "USER@EXAMPLE.COM", password: "password123" }));
    expect(signInMock).toHaveBeenCalled();

    signInMock.mockRejectedValueOnce(new MockAuthError("CredentialsSignin"));
    await expect(mod.loginAction(formData({ email: "user@example.com", password: "password123" }))).rejects.toThrow(
      "REDIRECT:/login?error=Invalid%20email%20or%20password",
    );

    const redirectError = new Error("redirect");
    signInMock.mockRejectedValueOnce(redirectError);
    isRedirectErrorMock.mockReturnValueOnce(true);
    await expect(mod.loginAction(formData({ email: "user@example.com", password: "password123" }))).rejects.toBe(
      redirectError,
    );
  });

  it("supports logout and signup validations", async () => {
    const mod = await import("@/app/actions");

    await mod.logoutAction();
    expect(signOutMock).toHaveBeenCalledWith({ redirectTo: "/login" });

    await expect(mod.signupAction(formData({ name: "", email: "a@example.com", password: "short", confirmPassword: "short" }))).rejects.toThrow(
      "REDIRECT:/signup?error=Name%2C%20email%2C%20and%20an%208%2B%20character%20password%20are%20required",
    );
    await expect(mod.signupAction(formData({ name: "A", email: "a@example.com", password: "password123", confirmPassword: "password124" }))).rejects.toThrow(
      "REDIRECT:/signup?error=Passwords%20do%20not%20match",
    );

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "existing" });
    await expect(mod.signupAction(formData({ name: "A", email: "a@example.com", password: "password123", confirmPassword: "password123" }))).rejects.toThrow(
      "REDIRECT:/signup?error=An%20account%20with%20that%20email%20already%20exists",
    );

    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    await mod.signupAction(formData({ name: "A", email: "A@EXAMPLE.COM", password: "password123", confirmPassword: "password123" }));
    expect(mockPrisma.user.create).toHaveBeenCalledWith({
      data: { name: "A", email: "a@example.com", passwordHash: "hashed:password123" },
    });
    expect(signInMock).toHaveBeenLastCalledWith("credentials", expect.any(FormData));
  });

  it("creates evidence and optional file attachments", async () => {
    const mod = await import("@/app/actions");
    getCurrentUserRecordMock.mockResolvedValue({ id: "employee-1" });
    mockPrisma.evidence.create.mockResolvedValueOnce({ id: "evidence-1" });
    saveUploadMock.mockResolvedValueOnce({
      storageKey: "key-1",
      fileName: "proof.txt",
      contentType: "text/plain",
      fileSize: 12,
    });

    await expect(mod.createEvidenceAction(formData({ expectationItemId: "", title: "" }))).rejects.toThrow(
      "REDIRECT:/dashboard?error=Expectation%20and%20title%20are%20required",
    );

    const file = new File(["hello"], "proof.txt", { type: "text/plain" });
    await expect(
      mod.createEvidenceAction(
        formData({
          expectationItemId: "exp-1",
          title: "Proof",
          description: "Details",
          type: EvidenceType.FILE,
          visibility: EvidenceVisibility.SHARED,
          redirectTo: "/dashboard?pillar=1",
          file,
        }),
      ),
    ).rejects.toThrow("REDIRECT:/dashboard?pillar=1");

    expect(mockPrisma.evidence.create).toHaveBeenCalledWith({
      data: {
        employeeId: "employee-1",
        expectationItemId: "exp-1",
        title: "Proof",
        description: "Details",
        type: EvidenceType.FILE,
        visibility: EvidenceVisibility.SHARED,
        linkUrl: null,
        status: EvidenceStatus.DRAFT,
      },
    });
    expect(mockPrisma.evidenceAttachment.create).toHaveBeenCalledWith({
      data: {
        evidenceId: "evidence-1",
        fileName: "proof.txt",
        contentType: "text/plain",
        storageKey: "key-1",
        fileSize: 12,
      },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard");
  });

  it("updates evidence visibility, contents, and deletes employee-owned evidence", async () => {
    const mod = await import("@/app/actions");
    requireUserMock.mockResolvedValue({ id: "employee-1" });
    mockPrisma.evidence.findFirst.mockResolvedValueOnce({ id: "evidence-1" });
    saveUploadMock.mockResolvedValueOnce({
      storageKey: "key-2",
      fileName: "extra.txt",
      contentType: "text/plain",
      fileSize: 5,
    });

    await expect(
      mod.updateEvidenceVisibilityAction(formData({ evidenceId: "evidence-1", visibility: EvidenceVisibility.PRIVATE, redirectTo: "/dashboard?expectation=1" })),
    ).rejects.toThrow("REDIRECT:/dashboard?expectation=1");
    expect(mockPrisma.evidence.updateMany).toHaveBeenCalledWith({
      where: { id: "evidence-1", employeeId: "employee-1" },
      data: { visibility: EvidenceVisibility.PRIVATE },
    });

    await expect(mod.updateEvidenceAction(formData({ evidenceId: "evidence-1", title: "" }))).rejects.toThrow(
      "REDIRECT:/dashboard?error=Evidence%20title%20is%20required",
    );

    const file = new File(["more"], "extra.txt", { type: "text/plain" });
    await expect(
      mod.updateEvidenceAction(
        formData({
          evidenceId: "evidence-1",
          title: "Updated",
          description: "New",
          type: EvidenceType.LINK,
          visibility: EvidenceVisibility.SHARED,
          linkUrl: "https://example.com",
          redirectTo: "/dashboard?expectation=1",
          file,
        }),
      ),
    ).rejects.toThrow("REDIRECT:/dashboard?expectation=1");

    expect(mockPrisma.evidence.updateMany).toHaveBeenCalledWith({
      where: { id: "evidence-1", employeeId: "employee-1" },
      data: {
        title: "Updated",
        description: "New",
        type: EvidenceType.LINK,
        visibility: EvidenceVisibility.SHARED,
        linkUrl: "https://example.com",
      },
    });
    expect(mockPrisma.evidenceAttachment.create).toHaveBeenCalled();

    await expect(
      mod.deleteEvidenceAction(formData({ evidenceId: "evidence-1", redirectTo: "/dashboard?expectation=1" })),
    ).rejects.toThrow("REDIRECT:/dashboard?expectation=1");
    expect(mockPrisma.evidence.deleteMany).toHaveBeenCalledWith({ where: { id: "evidence-1", employeeId: "employee-1" } });
  });

  it("creates reviews only for direct managers or admins and marks evidence reviewed", async () => {
    const mod = await import("@/app/actions");

    requireManagerMock.mockResolvedValueOnce({ id: "manager-1", isAdmin: false });
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    await expect(
      mod.createReviewAction(formData({ evidenceId: "evidence-1", employeeId: "employee-1", outcome: ReviewOutcome.VALIDATED })),
    ).rejects.toThrow("REDIRECT:/manager");

    requireManagerMock.mockResolvedValueOnce({ id: "manager-1", isAdmin: true });
    mockPrisma.user.findFirst.mockResolvedValueOnce(null);
    await expect(
      mod.createReviewAction(
        formData({ evidenceId: "evidence-1", employeeId: "employee-1", outcome: ReviewOutcome.CHALLENGED, comment: "Need more detail" }),
      ),
    ).rejects.toThrow("REDIRECT:/manager/employees/employee-1");

    expect(mockPrisma.review.create).toHaveBeenCalledWith({
      data: {
        evidenceId: "evidence-1",
        reviewerId: "manager-1",
        outcome: ReviewOutcome.CHALLENGED,
        comment: "Need more detail",
      },
    });
    expect(mockPrisma.evidence.update).toHaveBeenCalledWith({
      where: { id: "evidence-1" },
      data: { status: EvidenceStatus.REVIEWED },
    });
  });

  it("covers admin ladder creation helpers and duplicate handling", async () => {
    const mod = await import("@/app/actions");
    requireAdminMock.mockResolvedValue({ id: "admin-1" });

    await expect(mod.createPathAction(formData({ name: "" }))).rejects.toThrow(
      "REDIRECT:/admin/ladder?error=Path%20name%20is%20required",
    );

    mockPrisma.careerPath.create.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "1" }));
    await expect(mod.createPathAction(formData({ name: "Engineering" }))).rejects.toThrow(
      "REDIRECT:/admin/ladder?error=Career%20path%20already%20exists",
    );

    await expect(mod.createLevelAction(formData({ name: "Engineer I" }))).rejects.toThrow("REDIRECT:/admin/ladder");
    await expect(mod.createPillarAction(formData({ name: "DEX", sortOrder: "1" }))).rejects.toThrow("REDIRECT:/admin/ladder");
    await expect(
      mod.attachLevelToPathAction(formData({ careerPathId: "path-1", levelId: "level-1", sortOrder: "2" })),
    ).rejects.toThrow("REDIRECT:/admin/ladder");

    await expect(mod.createExpectationAction(formData({ levelId: "", pillarId: "", title: "", description: "" }))).rejects.toThrow(
      "REDIRECT:/admin/ladder?error=Level%2C%20pillar%2C%20title%2C%20and%20description%20are%20required",
    );
    await expect(
      mod.createExpectationAction(formData({ levelId: "level-1", pillarId: "pillar-1", title: "Title", description: "Description", guidance: "Guide", sortOrder: "3" })),
    ).rejects.toThrow("REDIRECT:/admin/ladder");
  });

  it("derives the next target level during user assignment when needed", async () => {
    const mod = await import("@/app/actions");
    requireAdminMock.mockResolvedValue({ id: "admin-1" });
    mockPrisma.pathLevel.findFirst
      .mockResolvedValueOnce({ sortOrder: 2 })
      .mockResolvedValueOnce({ levelId: "level-3" });

    await expect(
      mod.updateUserAssignmentAction(
        formData({ userId: "user-1", assignedPathId: "path-1", currentLevelId: "level-2", managerId: "manager-1", isAdmin: "on" }),
      ),
    ).rejects.toThrow("REDIRECT:/admin/users");

    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: {
        assignedPathId: "path-1",
        currentLevelId: "level-2",
        targetLevelId: "level-3",
        managerId: "manager-1",
        isAdmin: true,
      },
    });
  });
});
