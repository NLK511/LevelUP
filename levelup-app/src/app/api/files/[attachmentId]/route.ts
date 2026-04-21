import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { readUpload } from "@/lib/storage";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ attachmentId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { attachmentId } = await params;
  const attachment = await prisma.evidenceAttachment.findUnique({
    where: { id: attachmentId },
    include: {
      evidence: {
        include: {
          employee: { include: { directReports: { select: { id: true } } } },
        },
      },
    },
  });

  if (!attachment) {
    return new NextResponse("Not found", { status: 404 });
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, isAdmin: true },
  });

  if (!currentUser) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const isOwner = attachment.evidence.employeeId === currentUser.id;
  const isAdmin = currentUser.isAdmin;
  const isDirectManager = attachment.evidence.employee.managerId === currentUser.id;
  const isVisibleShared = attachment.evidence.visibility === "SHARED";

  if (!isOwner && !isAdmin && !(isDirectManager && isVisibleShared)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const file = await readUpload(attachment.storageKey);

  return new NextResponse(file, {
    headers: {
      "Content-Type": attachment.contentType,
      "Content-Disposition": `attachment; filename="${attachment.fileName}"`,
    },
  });
}
