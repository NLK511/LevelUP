"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import bcrypt from "bcryptjs";
import { EvidenceStatus, EvidenceType, EvidenceVisibility, Prisma, ReviewOutcome } from "@prisma/client";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getCurrentUserRecord, requireAdmin, requireManager, requireUser } from "@/lib/auth-helpers";
import { saveUpload } from "@/lib/storage";

function asString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function asNullableString(formData: FormData, key: string) {
  const value = asString(formData, key);
  return value.length > 0 ? value : null;
}

function handleAdminCreateError(error: unknown, entityName: string, redirectPath: string) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      redirect(`${redirectPath}?error=${encodeURIComponent(`${entityName} already exists`)}`);
    }
  }

  throw error;
}

function redirectToTarget(formData: FormData, fallbackPath: string) {
  const redirectTo = asNullableString(formData, "redirectTo");
  redirect(redirectTo ?? fallbackPath);
}

export async function loginAction(formData: FormData) {
  const email = asString(formData, "email").toLowerCase();
  const password = asString(formData, "password");
  const signInFormData = new FormData();
  signInFormData.set("email", email);
  signInFormData.set("password", password);
  signInFormData.set("redirectTo", "/dashboard");

  try {
    await signIn("credentials", signInFormData);
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }

    if (error instanceof AuthError) {
      redirect(`/login?error=${encodeURIComponent("Invalid email or password")}`);
    }

    throw error;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function signupAction(formData: FormData) {
  const name = asString(formData, "name");
  const email = asString(formData, "email").toLowerCase();
  const password = asString(formData, "password");
  const confirmPassword = asString(formData, "confirmPassword");

  if (!name || !email || password.length < 8) {
    redirect(`/signup?error=${encodeURIComponent("Name, email, and an 8+ character password are required")}`);
  }

  if (password !== confirmPassword) {
    redirect(`/signup?error=${encodeURIComponent("Passwords do not match")}`);
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    redirect(`/signup?error=${encodeURIComponent("An account with that email already exists")}`);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
    },
  });

  const signInFormData = new FormData();
  signInFormData.set("email", email);
  signInFormData.set("password", password);
  signInFormData.set("redirectTo", "/dashboard");

  await signIn("credentials", signInFormData);
}

export async function createEvidenceAction(formData: FormData) {
  const user = await getCurrentUserRecord();
  const expectationItemId = asString(formData, "expectationItemId");
  const title = asString(formData, "title");
  const description = asNullableString(formData, "description");
  const type = asString(formData, "type") as EvidenceType;
  const visibility = asString(formData, "visibility") as EvidenceVisibility;
  const linkUrl = asNullableString(formData, "linkUrl");
  const file = formData.get("file");

  if (!title || !expectationItemId) {
    redirect(`/dashboard?error=${encodeURIComponent("Expectation and title are required")}`);
  }

  const evidence = await prisma.evidence.create({
    data: {
      employeeId: user.id,
      expectationItemId,
      title,
      description,
      type,
      visibility,
      linkUrl,
      status: EvidenceStatus.DRAFT,
    },
  });

  if (file instanceof File && file.size > 0) {
    const upload = await saveUpload(file);
    await prisma.evidenceAttachment.create({
      data: {
        evidenceId: evidence.id,
        fileName: upload.fileName,
        contentType: upload.contentType,
        storageKey: upload.storageKey,
        fileSize: upload.fileSize,
      },
    });
  }

  revalidatePath("/dashboard");
  redirectToTarget(formData, "/dashboard");
}

export async function updateEvidenceVisibilityAction(formData: FormData) {
  const user = await requireUser();
  const evidenceId = asString(formData, "evidenceId");
  const visibility = asString(formData, "visibility") as EvidenceVisibility;

  await prisma.evidence.updateMany({
    where: { id: evidenceId, employeeId: user.id },
    data: { visibility },
  });

  revalidatePath("/dashboard");
  redirectToTarget(formData, "/dashboard");
}

export async function updateEvidenceAction(formData: FormData) {
  const user = await requireUser();
  const evidenceId = asString(formData, "evidenceId");
  const title = asString(formData, "title");
  const description = asNullableString(formData, "description");
  const type = asString(formData, "type") as EvidenceType;
  const visibility = asString(formData, "visibility") as EvidenceVisibility;
  const linkUrl = asNullableString(formData, "linkUrl");
  const file = formData.get("file");

  if (!title) {
    redirect(`/dashboard?error=${encodeURIComponent("Evidence title is required")}`);
  }

  await prisma.evidence.updateMany({
    where: { id: evidenceId, employeeId: user.id },
    data: {
      title,
      description,
      type,
      visibility,
      linkUrl,
    },
  });

  if (file instanceof File && file.size > 0) {
    const existing = await prisma.evidence.findFirst({
      where: { id: evidenceId, employeeId: user.id },
      select: { id: true },
    });

    if (existing) {
      const upload = await saveUpload(file);
      await prisma.evidenceAttachment.create({
        data: {
          evidenceId: existing.id,
          fileName: upload.fileName,
          contentType: upload.contentType,
          storageKey: upload.storageKey,
          fileSize: upload.fileSize,
        },
      });
    }
  }

  revalidatePath("/dashboard");
  redirectToTarget(formData, "/dashboard");
}

export async function deleteEvidenceAction(formData: FormData) {
  const user = await requireUser();
  const evidenceId = asString(formData, "evidenceId");

  await prisma.evidence.deleteMany({ where: { id: evidenceId, employeeId: user.id } });

  revalidatePath("/dashboard");
  redirectToTarget(formData, "/dashboard");
}

export async function createReviewAction(formData: FormData) {
  const manager = await requireManager();
  const evidenceId = asString(formData, "evidenceId");
  const employeeId = asString(formData, "employeeId");
  const outcome = asString(formData, "outcome") as ReviewOutcome;
  const comment = asNullableString(formData, "comment");

  const employee = await prisma.user.findFirst({ where: { id: employeeId, managerId: manager.id } });
  if (!employee && !manager.isAdmin) {
    redirect("/manager");
  }

  await prisma.review.create({
    data: {
      evidenceId,
      reviewerId: manager.id,
      outcome,
      comment,
    },
  });

  await prisma.evidence.update({
    where: { id: evidenceId },
    data: { status: EvidenceStatus.REVIEWED },
  });

  revalidatePath(`/manager/employees/${employeeId}`);
  redirect(`/manager/employees/${employeeId}`);
}

export async function createPathAction(formData: FormData) {
  await requireAdmin();
  const name = asString(formData, "name");
  const description = asNullableString(formData, "description");
  if (!name) redirect(`/admin/ladder?error=${encodeURIComponent("Path name is required")}`);

  try {
    await prisma.careerPath.create({ data: { name, description } });
  } catch (error) {
    handleAdminCreateError(error, "Career path", "/admin/ladder");
  }

  revalidatePath("/admin/ladder");
  redirect("/admin/ladder");
}

export async function createLevelAction(formData: FormData) {
  await requireAdmin();
  const name = asString(formData, "name");
  const description = asNullableString(formData, "description");
  if (!name) redirect(`/admin/ladder?error=${encodeURIComponent("Level name is required")}`);

  try {
    await prisma.level.create({ data: { name, description } });
  } catch (error) {
    handleAdminCreateError(error, "Level", "/admin/ladder");
  }

  revalidatePath("/admin/ladder");
  redirect("/admin/ladder");
}

export async function attachLevelToPathAction(formData: FormData) {
  await requireAdmin();
  const careerPathId = asString(formData, "careerPathId");
  const levelId = asString(formData, "levelId");
  const sortOrder = Number(asString(formData, "sortOrder")) || 0;

  try {
    await prisma.pathLevel.upsert({
      where: { careerPathId_levelId: { careerPathId, levelId } },
      update: { sortOrder },
      create: { careerPathId, levelId, sortOrder },
    });
  } catch (error) {
    handleAdminCreateError(error, "Path level mapping", "/admin/ladder");
  }

  revalidatePath("/admin/ladder");
  redirect("/admin/ladder");
}

export async function createPillarAction(formData: FormData) {
  await requireAdmin();
  const name = asString(formData, "name");
  const description = asNullableString(formData, "description");
  const sortOrder = Number(asString(formData, "sortOrder")) || 0;
  if (!name) redirect(`/admin/ladder?error=${encodeURIComponent("Pillar name is required")}`);

  try {
    await prisma.pillar.create({ data: { name, description, sortOrder } });
  } catch (error) {
    handleAdminCreateError(error, "Pillar", "/admin/ladder");
  }

  revalidatePath("/admin/ladder");
  redirect("/admin/ladder");
}

export async function createExpectationAction(formData: FormData) {
  await requireAdmin();
  const levelId = asString(formData, "levelId");
  const pillarId = asString(formData, "pillarId");
  const title = asString(formData, "title");
  const description = asString(formData, "description");
  const guidance = asNullableString(formData, "guidance");
  const sortOrder = Number(asString(formData, "sortOrder")) || 0;

  if (!levelId || !pillarId || !title || !description) {
    redirect(`/admin/ladder?error=${encodeURIComponent("Level, pillar, title, and description are required")}`);
  }

  try {
    await prisma.expectationItem.create({
      data: { levelId, pillarId, title, description, guidance, sortOrder },
    });
  } catch (error) {
    handleAdminCreateError(error, "Expectation item", "/admin/ladder");
  }

  revalidatePath("/admin/ladder");
  redirect("/admin/ladder");
}

export async function updateUserAssignmentAction(formData: FormData) {
  await requireAdmin();
  const userId = asString(formData, "userId");
  const assignedPathId = asNullableString(formData, "assignedPathId");
  const currentLevelId = asNullableString(formData, "currentLevelId");
  let targetLevelId = asNullableString(formData, "targetLevelId");
  const managerId = asNullableString(formData, "managerId");
  const isAdmin = asString(formData, "isAdmin") === "on";

  if (!targetLevelId && assignedPathId && currentLevelId) {
    const currentPathLevel = await prisma.pathLevel.findFirst({
      where: { careerPathId: assignedPathId, levelId: currentLevelId },
    });

    if (currentPathLevel) {
      const nextPathLevel = await prisma.pathLevel.findFirst({
        where: { careerPathId: assignedPathId, sortOrder: currentPathLevel.sortOrder + 1 },
      });
      targetLevelId = nextPathLevel?.levelId ?? null;
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data: { assignedPathId, currentLevelId, targetLevelId, managerId, isAdmin },
  });

  revalidatePath("/admin/users");
  redirect("/admin/users");
}
