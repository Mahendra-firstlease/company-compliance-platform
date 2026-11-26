import { prisma } from "@/lib/prisma";

export interface PlatformSettingsMap {
  company_legal_name: string;
  company_gstin: string;
  company_address: string;
  support_email: string;
  support_phone: string;
}

export function getDefaultPlatformSettings(): PlatformSettingsMap {
  return {
    company_legal_name:
      process.env.COMPANY_LEGAL_NAME || "Compliance Portal India Pvt. Ltd.",
    company_gstin: process.env.COMPANY_GSTIN || "27AABCC1234D1Z5",
    company_address:
      process.env.COMPANY_ADDRESS ||
      "402, Corporate Tower, Nariman Point, Mumbai, Maharashtra 400021",
    support_email:
      process.env.SUPPORT_EMAIL || "support@complianceportalindia.com",
    support_phone: process.env.SUPPORT_PHONE || "+91 99999 88888",
  };
}

export async function getPlatformSettings(): Promise<PlatformSettingsMap> {
  const defaults = getDefaultPlatformSettings();

  try {
    const client = prisma as any;
    if (!client.platformSetting) {
      return defaults;
    }
    const rows: Array<{ key: string; value: string }> =
      await client.platformSetting.findMany();
    const map: Record<string, string> = {};
    for (const row of rows) {
      if (row.key && typeof row.value === "string") {
        map[row.key] = row.value;
      }
    }
    return {
      company_legal_name: map.company_legal_name || defaults.company_legal_name,
      company_gstin: map.company_gstin || defaults.company_gstin,
      company_address: map.company_address || defaults.company_address,
      support_email: map.support_email || defaults.support_email,
      support_phone: map.support_phone || defaults.support_phone,
    };
  } catch {
    return defaults;
  }
}
