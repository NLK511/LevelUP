import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return session.user;
}

export async function getCurrentUserRecord() {
  const sessionUser = await requireUser();
  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    include: {
      assignedPath: true,
      currentLevel: true,
      targetLevel: true,
      manager: true,
      directReports: { select: { id: true } },
    },
  });

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUserRecord();
  if (!user.isAdmin) {
    redirect("/dashboard");
  }
  return user;
}

export async function requireManager() {
  const user = await getCurrentUserRecord();
  const managesPeople = user.directReports.length > 0;
  if (!managesPeople && !user.isAdmin) {
    redirect("/dashboard");
  }
  return user;
}
