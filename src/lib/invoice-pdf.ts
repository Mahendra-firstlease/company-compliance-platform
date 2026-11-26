import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface InvoicePdfData {
  invoiceNumber: string;
  invoiceDate: Date | string;
  applicationId: string;
  serviceTitle: string;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
  customerGstin?: string | null;
  sellerName?: string | null;
  sellerGstin?: string | null;
  sellerAddress?: string | null;
  governmentFee: number;
  professionalFee: number;
  totalPaid: number;
  discountAmount?: number;
  couponCode?: string | null;
  transactionId?: string | null;
  paymentMethod?: string | null;
}

export interface InvoiceTaxBreakdown {
  governmentFee: number;
  taxableProfessionalFee: number;
  cgst: number;
  sgst: number;
  totalGst: number;
  discountAmount: number;
  totalPaid: number;
}

export function buildInvoiceNumber(date: Date, seed: string): string {
  const year = date.getFullYear();
  const cleanSeed = seed.replace(/[^A-Za-z0-9]/g, "").slice(-6).toUpperCase() || "000001";
  return `CPI-INV-${year}-${cleanSeed}`;
}

/**
 * Computes GST-inclusive (Option 1) tax breakdown on professional fees.
 * Statutory government fees are treated as non-taxable pass-through reimbursements (0% GST).
 */
export function calculateInvoiceBreakdown(params: {
  governmentFee: number;
  professionalFee: number;
  totalPaid: number;
  discountAmount?: number;
}): InvoiceTaxBreakdown {
  const govtFee = Math.max(0, Math.round((params.governmentFee || 0) * 100) / 100);
  const netPaid = Math.max(0, Math.round((params.totalPaid || 0) * 100) / 100);
  const discountAmount = Math.max(0, Math.round((params.discountAmount || 0) * 100) / 100);

  // Net professional fee collected (inclusive of 18% GST)
  const grossProfessional = Math.max(0, Math.round((netPaid - govtFee) * 100) / 100);
  const taxableProfessionalFee = Math.round((grossProfessional / 1.18) * 100) / 100;
  const totalGst = Math.round((grossProfessional - taxableProfessionalFee) * 100) / 100;
  const cgst = Math.round((totalGst / 2) * 100) / 100;
  const sgst = Math.round((totalGst - cgst) * 100) / 100;

  return {
    governmentFee: govtFee,
    taxableProfessionalFee,
    cgst,
    sgst,
    totalGst,
    discountAmount,
    totalPaid: netPaid,
  };
}

function formatInr(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function sanitizeWinAnsi(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, " ").trim();
}

export async function generateInvoicePdf(data: InvoicePdfData): Promise<Uint8Array> {
  const sellerName =
    data.sellerName ||
    process.env.COMPANY_LEGAL_NAME ||
    "Compliance Portal India Pvt. Ltd.";
  const sellerGstin =
    data.sellerGstin || process.env.COMPANY_GSTIN || "27AABCC1234D1Z5";
  const sellerAddress =
    data.sellerAddress ||
    process.env.COMPANY_ADDRESS ||
    "402, Corporate Tower, Nariman Point, Mumbai, Maharashtra 400021";

  const breakdown = calculateInvoiceBreakdown({
    governmentFee: data.governmentFee,
    professionalFee: data.professionalFee,
    totalPaid: data.totalPaid,
    discountAmount: data.discountAmount,
  });

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const teal = rgb(0.114, 0.42, 0.412); // #1D6B69
  const slate900 = rgb(0.059, 0.09, 0.165);
  const slate600 = rgb(0.278, 0.333, 0.412);
  const slate400 = rgb(0.58, 0.639, 0.722);
  const borderGray = rgb(0.886, 0.91, 0.941);
  const lightBg = rgb(0.973, 0.98, 0.988);
  const emerald = rgb(0.024, 0.373, 0.275);

  const margin = 44;
  let y = height - 48;

  // Top Accent Bar
  page.drawRectangle({
    x: 0,
    y: height - 8,
    width,
    height: 8,
    color: teal,
  });

  // Seller Header (Left)
  page.drawText(sanitizeWinAnsi(sellerName), {
    x: margin,
    y,
    size: 15,
    font: fontBold,
    color: teal,
  });
  page.drawText(`GSTIN: ${sanitizeWinAnsi(sellerGstin)}`, {
    x: margin,
    y: y - 16,
    size: 9,
    font: fontBold,
    color: slate900,
  });
  const addrPart1 = sanitizeWinAnsi(sellerAddress).slice(0, 62);
  const addrPart2 = sanitizeWinAnsi(sellerAddress).slice(62);
  page.drawText(addrPart1, {
    x: margin,
    y: y - 29,
    size: 8.5,
    font: fontRegular,
    color: slate600,
  });
  if (addrPart2) {
    page.drawText(addrPart2, {
      x: margin,
      y: y - 40,
      size: 8.5,
      font: fontRegular,
      color: slate600,
    });
  }

  // TAX INVOICE Header (Right)
  const titleText = "TAX INVOICE";
  const titleWidth = fontBold.widthOfTextAtSize(titleText, 18);
  page.drawText(titleText, {
    x: width - margin - titleWidth,
    y,
    size: 18,
    font: fontBold,
    color: slate900,
  });

  const formattedDate = new Date(data.invoiceDate).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const rightMeta = [
    `Invoice No: ${sanitizeWinAnsi(data.invoiceNumber)}`,
    `Date: ${formattedDate}`,
    `Ref ID: ${sanitizeWinAnsi(data.applicationId)}`,
  ];
  rightMeta.forEach((line, idx) => {
    const w = fontRegular.widthOfTextAtSize(line, 9);
    page.drawText(line, {
      x: width - margin - w,
      y: y - 18 - idx * 13,
      size: 9,
      font: idx === 0 ? fontBold : fontRegular,
      color: idx === 0 ? slate900 : slate600,
    });
  });

  y -= 66;
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 1,
    color: borderGray,
  });

  // Billed To & Payment Meta Box
  y -= 22;
  page.drawText("BILLED TO", {
    x: margin,
    y,
    size: 8,
    font: fontBold,
    color: slate400,
  });
  page.drawText("PAYMENT DETAILS", {
    x: width / 2 + 20,
    y,
    size: 8,
    font: fontBold,
    color: slate400,
  });

  y -= 15;
  page.drawText(sanitizeWinAnsi(data.customerName || "Valued Customer"), {
    x: margin,
    y,
    size: 11,
    font: fontBold,
    color: slate900,
  });

  const buyerLines = [
    data.customerAddress ? sanitizeWinAnsi(data.customerAddress).slice(0, 48) : "India Registered Address",
    data.customerPhone ? `Phone: ${sanitizeWinAnsi(data.customerPhone)}` : "",
    data.customerEmail ? `Email: ${sanitizeWinAnsi(data.customerEmail)}` : "",
    data.customerGstin ? `Buyer GSTIN: ${sanitizeWinAnsi(data.customerGstin)}` : "",
  ].filter(Boolean);

  buyerLines.forEach((line, i) => {
    page.drawText(line, {
      x: margin,
      y: y - 14 - i * 13,
      size: 9,
      font: fontRegular,
      color: slate600,
    });
  });

  const payMetaLines = [
    `Status: PAID (${sanitizeWinAnsi(data.paymentMethod || "RAZORPAY")})`,
    data.transactionId ? `Txn ID: ${sanitizeWinAnsi(data.transactionId)}` : "Txn ID: Verified Gateway",
    `Currency: INR`,
    data.couponCode ? `Promo Code: ${sanitizeWinAnsi(data.couponCode)}` : "",
  ].filter(Boolean);

  payMetaLines.forEach((line, i) => {
    page.drawText(line, {
      x: width / 2 + 20,
      y: y - i * 14,
      size: 9,
      font: i === 0 ? fontBold : fontRegular,
      color: i === 0 ? emerald : slate600,
    });
  });

  // Line Items Table
  y -= 86;
  const tableWidth = width - margin * 2;
  page.drawRectangle({
    x: margin,
    y: y - 6,
    width: tableWidth,
    height: 24,
    color: lightBg,
    borderColor: borderGray,
    borderWidth: 1,
  });

  page.drawText("DESCRIPTION", {
    x: margin + 10,
    y: y + 2,
    size: 8.5,
    font: fontBold,
    color: slate600,
  });
  page.drawText("SAC", {
    x: margin + 305,
    y: y + 2,
    size: 8.5,
    font: fontBold,
    color: slate600,
  });
  const amtHdr = "AMOUNT (INR)";
  page.drawText(amtHdr, {
    x: width - margin - 10 - fontBold.widthOfTextAtSize(amtHdr, 8.5),
    y: y + 2,
    size: 8.5,
    font: fontBold,
    color: slate600,
  });

  const rows: Array<{ label: string; sac: string; amount: string; highlight?: boolean }> = [
    {
      label: `${sanitizeWinAnsi(data.serviceTitle)} - Professional Filing Fee (Taxable)`,
      sac: "998231",
      amount: formatInr(breakdown.taxableProfessionalFee),
    },
    {
      label: "CGST @ 9%",
      sac: "998231",
      amount: formatInr(breakdown.cgst),
    },
    {
      label: "SGST @ 9%",
      sac: "998231",
      amount: formatInr(breakdown.sgst),
    },
  ];

  if (breakdown.governmentFee > 0) {
    rows.push({
      label: "Statutory / Government Filing Fee (Exempt Pass-through)",
      sac: "N/A",
      amount: formatInr(breakdown.governmentFee),
    });
  }

  if (breakdown.discountAmount > 0) {
    rows.push({
      label: `Promotional Coupon Discount (${sanitizeWinAnsi(data.couponCode || "APPLIED")})`,
      sac: "-",
      amount: `- ${formatInr(breakdown.discountAmount)}`,
      highlight: true,
    });
  }

  let rowY = y - 28;
  rows.forEach((row) => {
    page.drawText(row.label.slice(0, 56), {
      x: margin + 10,
      y: rowY,
      size: 9.5,
      font: row.highlight ? fontBold : fontRegular,
      color: row.highlight ? emerald : slate900,
    });
    page.drawText(row.sac, {
      x: margin + 305,
      y: rowY,
      size: 9,
      font: fontRegular,
      color: slate600,
    });
    const amtW = fontRegular.widthOfTextAtSize(row.amount, 9.5);
    page.drawText(row.amount, {
      x: width - margin - 10 - amtW,
      y: rowY,
      size: 9.5,
      font: row.highlight ? fontBold : fontRegular,
      color: row.highlight ? emerald : slate900,
    });

    page.drawLine({
      start: { x: margin, y: rowY - 10 },
      end: { x: width - margin, y: rowY - 10 },
      thickness: 0.5,
      color: borderGray,
    });

    rowY -= 26;
  });

  // Total Paid Box
  rowY -= 12;
  page.drawRectangle({
    x: width - margin - 240,
    y: rowY - 10,
    width: 240,
    height: 32,
    color: lightBg,
    borderColor: teal,
    borderWidth: 1,
  });

  page.drawText("TOTAL PAID", {
    x: width - margin - 228,
    y: rowY + 2,
    size: 10,
    font: fontBold,
    color: slate900,
  });

  const totalText = formatInr(breakdown.totalPaid);
  const totalW = fontBold.widthOfTextAtSize(totalText, 12);
  page.drawText(totalText, {
    x: width - margin - 12 - totalW,
    y: rowY + 1,
    size: 12,
    font: fontBold,
    color: teal,
  });

  // Footer
  page.drawLine({
    start: { x: margin, y: 74 },
    end: { x: width - margin, y: 74 },
    thickness: 0.5,
    color: borderGray,
  });
  page.drawText(
    "This is a computer-generated GST Tax Invoice and does not require a physical signature.",
    {
      x: margin,
      y: 56,
      size: 8.5,
      font: fontRegular,
      color: slate400,
    },
  );
  page.drawText("Compliance Portal India | https://complianceportalindia.com", {
    x: margin,
    y: 43,
    size: 8,
    font: fontRegular,
    color: slate400,
  });

  return pdfDoc.save();
}
