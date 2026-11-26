import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config(); // Fallback to .env

import { services } from "../src/data/services";
import bcrypt from "bcryptjs";

async function main() {
  const { prisma } = await import("../src/lib/prisma");
  console.log("Starting database seed with updated services catalog...");

  // 1. Seed Master Admin User Account
  const adminEmail = process.env.ADMIN_EMAIL || "admin@complianceportalindia.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin@12345";
  const adminPasswordHash = await bcrypt.hash(adminPassword, 10);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      role: "ADMIN",
      passwordHash: adminPasswordHash,
    },
    create: {
      id: "usr_admin_master",
      name: "Platform Administrator",
      email: adminEmail,
      phone: "+91 9999988888",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
  });

  console.log("✅ Admin account provisioned:", adminUser.email, "(Role: ADMIN)");

  // 2. Seed Services Catalog & Detailed Statutory Metadata
  let seededCount = 0;
  for (const s of services) {
    const benefits = s.details?.benefits || s.benefits || [];
    const eligibility = s.details?.eligibility || s.eligibility || [];
    const requiredDocuments = s.details?.requiredDocuments || s.requiredDocuments || [];
    const faqs = s.details?.faqs || s.faqs || [];
    const packageDeliverables = s.details?.packageDeliverables || [];

    const existingService = await prisma.service.findUnique({
      where: { slug: s.slug },
    });

    if (existingService) {
      // Update main service record
      await prisma.service.update({
        where: { id: existingService.id },
        data: {
          title: s.title,
          shortDescription: s.shortDescription,
          description: s.description || s.shortDescription,
          image: s.image,
          price: s.price,
          originalPrice: s.originalPrice,
          governmentFee: s.governmentFee || 0,
          professionalFee: s.professionalFee || s.price,
          duration: s.duration,
          featured: s.featured || false,
          popular: s.popular || false,
        },
      });

      // Update without reading existing JSON values, so manually added columns
      // with invalid legacy values do not prevent the seed from repairing them.
      const detailUpdate = await prisma.serviceDetail.updateMany({
        where: { serviceId: existingService.id },
        data: {
          benefits,
          eligibility,
          requiredDocuments,
          faqs,
          packageDeliverables,
        },
      });

      if (detailUpdate.count === 0) {
        await prisma.serviceDetail.create({
          data: {
            serviceId: existingService.id,
            benefits,
            eligibility,
            requiredDocuments,
            faqs,
            packageDeliverables,
          },
          select: { id: true },
        });
      }
    } else {
      // Create new service record
      await prisma.service.create({
        data: {
          id: s.id,
          slug: s.slug,
          title: s.title,
          shortDescription: s.shortDescription,
          description: s.description || s.shortDescription,
          image: s.image,
          price: s.price,
          originalPrice: s.originalPrice,
          governmentFee: s.governmentFee || 0,
          professionalFee: s.professionalFee || s.price,
          duration: s.duration,
          featured: s.featured || false,
          popular: s.popular || false,
          details: {
            create: {
              benefits,
              eligibility,
              requiredDocuments,
              faqs,
              packageDeliverables,
            },
          },
        },
      });
    }

    seededCount++;
    console.log(`  └─ Synced service [${seededCount}/${services.length}]: ${s.title} (${s.slug})`);
  }

  const starterCoupons = [
    { code: "STARTUP1000", discountType: "FLAT", discountValue: 1000, minOrderValue: 2999, status: "ACTIVE" },
    { code: "COMPLIANCE20", discountType: "PERCENTAGE", discountValue: 20, minOrderValue: 4999, status: "ACTIVE" },
    { code: "COMPLIANCE500", discountType: "FLAT", discountValue: 500, minOrderValue: 1499, status: "ACTIVE" },
    { code: "FESTIVE15", discountType: "PERCENTAGE", discountValue: 15, minOrderValue: 1999, status: "EXPIRED" },
  ];

  for (const coupon of starterCoupons) {
    await prisma.coupon.upsert({
      where: { code: coupon.code },
      update: {},
      create: coupon,
    });
  }

  console.log(`\n🎉 Database seed completed successfully! Total services synced: ${seededCount}`);
}

main()
  .catch((e) => {
    console.error("❌ Error during database seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    try {
      const { prisma } = await import("../src/lib/prisma");
      await prisma.$disconnect();
    } catch {}
  });
