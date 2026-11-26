import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-response";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function PUT(request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json(
        { error: "Access denied. Admin privileges required." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();

    const { name, role, email, phone, specialization, status, activeCases, completedCases, slaRate } = body;

    if (!id) {
      return NextResponse.json(
        { error: "Team member ID is required." },
        { status: 400 }
      );
    }

    const updated = await prisma.teamMember.update({
      where: { id },
      data: {
        ...(name && { name: name.trim() }),
        ...(role && { role: role.trim() }),
        ...(email && { email: email.trim().toLowerCase() }),
        ...(phone && { phone: phone.trim() }),
        ...(specialization && { specialization: specialization.trim() }),
        ...(status && { status }),
        ...(activeCases !== undefined && { activeCases: Number(activeCases) }),
        ...(completedCases !== undefined && { completedCases: Number(completedCases) }),
        ...(slaRate && { slaRate }),
      },
    });

    return NextResponse.json(
      { success: true, message: "Team member updated successfully!", member: updated },
      { status: 200 }
    );
  } catch (error: any) {
    return handleApiError(error, "Failed to update team member.");
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json(
        { error: "Access denied. Admin privileges required." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "Team member ID is required." },
        { status: 400 }
      );
    }

    await prisma.teamMember.delete({
      where: { id },
    });

    return NextResponse.json(
      { success: true, message: "Team member removed successfully." },
      { status: 200 }
    );
  } catch (error: any) {
    return handleApiError(error, "Failed to delete team member.");
  }
}
