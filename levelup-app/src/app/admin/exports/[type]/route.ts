import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { toCsv } from "@/lib/csv";
import { prisma } from "@/lib/prisma";
import { calculateEmployeeProgress } from "@/lib/progress";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isAdmin: true },
  });

  if (!currentUser?.isAdmin) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const { type } = await params;
  let rows: Array<Record<string, unknown>> = [];

  if (type === "users") {
    const users = await prisma.user.findMany({ include: { manager: true, assignedPath: true, currentLevel: true, targetLevel: true } });
    rows = users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      isAdmin: user.isAdmin,
      manager: user.manager?.email,
      careerPath: user.assignedPath?.name,
      currentLevel: user.currentLevel?.name,
      targetLevel: user.targetLevel?.name,
      active: user.active,
      createdAt: user.createdAt.toISOString(),
    }));
  } else if (type === "ladder") {
    const expectations = await prisma.expectationItem.findMany({ include: { level: true, pillar: true } });
    rows = expectations.map((item) => ({
      id: item.id,
      level: item.level.name,
      pillar: item.pillar.name,
      title: item.title,
      description: item.description,
      guidance: item.guidance,
      active: item.active,
      sortOrder: item.sortOrder,
    }));
  } else if (type === "evidence") {
    const evidence = await prisma.evidence.findMany({ include: { employee: true, expectationItem: true, attachments: true } });
    rows = evidence.map((item) => ({
      id: item.id,
      employee: item.employee.email,
      expectation: item.expectationItem.title,
      title: item.title,
      type: item.type,
      visibility: item.visibility,
      status: item.status,
      attachmentCount: item.attachments.length,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    }));
  } else if (type === "reviews") {
    const reviews = await prisma.review.findMany({ include: { reviewer: true, evidence: { include: { employee: true } } } });
    rows = reviews.map((item) => ({
      id: item.id,
      reviewer: item.reviewer.email,
      employee: item.evidence.employee.email,
      evidenceId: item.evidence.id,
      outcome: item.outcome,
      comment: item.comment,
      createdAt: item.createdAt.toISOString(),
    }));
  } else if (type === "progress") {
    const users = await prisma.user.findMany({ include: { targetLevel: true } });
    rows = [];
    for (const user of users) {
      if (!user.targetLevelId) continue;
      const expectations = await prisma.expectationItem.findMany({
        where: { levelId: user.targetLevelId, active: true },
        include: { evidence: { where: { employeeId: user.id }, include: { reviews: { orderBy: { createdAt: "desc" } } } } },
      });
      const progress = calculateEmployeeProgress(expectations);
      rows.push({
        employee: user.email,
        targetLevel: user.targetLevel?.name,
        coveragePercent: progress.coveragePercent,
        validatedPercent: progress.validatedPercent,
      });
    }
  } else {
    return new NextResponse("Not found", { status: 404 });
  }

  const csv = toCsv(rows);
  const headers = new Headers();
  headers.set("Content-Type", "text/csv; charset=utf-8");
  headers.set("Content-Disposition", `attachment; filename=${type}.csv`);

  return new NextResponse(csv, { headers });
}
