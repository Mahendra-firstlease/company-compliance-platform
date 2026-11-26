import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { handleApiError } from "@/lib/api-response";

// Initial default seed members if table is empty
const INITIAL_SEED_MEMBERS = [
  {
    name: "Anjali Gupta",
    role: "Senior CA Consultant",
    email: "anjali.gupta@complianceportalindia.com",
    phone: "+91 98765 12345",
    specialization: "MCA Incorporation & GST Registration",
    activeCases: 4,
    completedCases: 142,
    slaRate: "98.5%",
    status: "AVAILABLE",
  },
  {
    name: "Rahul Sharma",
    role: "Company Secretary (CS)",
    email: "rahul.sharma@complianceportalindia.com",
    phone: "+91 98765 23456",
    specialization: "Trademark & Intellectual Property",
    activeCases: 6,
    completedCases: 98,
    slaRate: "96.2%",
    status: "BUSY",
  },
  {
    name: "Vikram Malhotra",
    role: "Legal Desk Advocate",
    email: "vikram.malhotra@complianceportalindia.com",
    phone: "+91 98765 34567",
    specialization: "FSSAI & Udyam Compliance",
    activeCases: 2,
    completedCases: 176,
    slaRate: "99.1%",
    status: "AVAILABLE",
  },
];

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const userRole = (session.user as any)?.role || "CLIENT";
    if (userRole !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin access required." }, { status: 403 });
    }

    let members = await prisma.teamMember.findMany({
      orderBy: { createdAt: "desc" },
    }).catch(() => []);

    if (!members || members.length === 0) {
      // Auto-seed default team members into MySQL
      for (const m of INITIAL_SEED_MEMBERS) {
        await prisma.teamMember.create({ data: m }).catch(() => {});
      }
      members = await prisma.teamMember.findMany({
        orderBy: { createdAt: "desc" },
      }).catch(() => []);
    }

    return NextResponse.json(members, { status: 200 });
  } catch (error: any) {
    console.error("[API/Admin/Team GET] Error fetching team members:", error);
    // Return initial seed members as graceful fallback
    return NextResponse.json(INITIAL_SEED_MEMBERS, { status: 200 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const userRole = (session.user as any)?.role || "CLIENT";
    if (userRole !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin access required." }, { status: 403 });
    }

    const body = await request.json();
    const { name, role, email, phone, specialization, status } = body;

    if (!name || !name.trim() || !email || !email.trim()) {
      return NextResponse.json(
        { error: "Specialist name and email address are required." },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check if email already exists
    const existing = await prisma.teamMember.findUnique({
      where: { email: cleanEmail },
    });

    if (existing) {
      return NextResponse.json(
        { error: "A specialist with this email address already exists." },
        { status: 400 }
      );
    }

    const newMember = await prisma.teamMember.create({
      data: {
        name: name.trim(),
        role: role || "Chartered Accountant (CA)",
        email: cleanEmail,
        phone: phone || "+91 98765 99999",
        specialization: specialization || "MCA & GST Compliance",
        activeCases: 0,
        completedCases: 0,
        slaRate: "100%",
        status: status || "AVAILABLE",
      },
    });

    return NextResponse.json(
      { success: true, message: "Specialist added successfully!", member: newMember },
      { status: 201 }
    );
  } catch (error: any) {
    return handleApiError(error, "Failed to create team member.");
  }
}
