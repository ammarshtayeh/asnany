#!/usr/bin/env node
/**
 * Generate Palestine doctors contacts CSV + HTML + PDF.
 * Usage: npm run generate:palestine-doctors-pdf
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const dataPath = path.join(root, "docs", "doctors", "palestine-doctors-contacts.json");
const outDir = path.join(root, "docs", "doctors");
const csvPath = path.join(outDir, "palestine-doctors-contacts.csv");
const htmlPath = path.join(outDir, "palestine-doctors-contacts.html");
const pdfPath = path.join(outDir, "palestine-doctors-contacts.pdf");

const CITY_ORDER = [
  "رام الله",
  "نابلس",
  "الخليل",
  "بيت لحم",
  "جنين",
  "طولكرم",
  "قلقيلية",
  "سلفيت",
  "طوباس",
  "أريحا",
  "القدس",
  "غزة",
  "خان يونس",
  "رفح",
];

const SPEC_ORDER = ["أسنان", "عيون", "جلدية", "أنف وأذن وحنجرة", "تجميل", "مختبرات", "مراكز طبية"];

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function csvEscape(value) {
  const s = String(value || "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toWaDigits(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("970") || d.startsWith("972")) return d;
  if (d.startsWith("0")) return `970${d.slice(1)}`;
  if (d.length === 9 && (d.startsWith("5") || d.startsWith("9"))) return `970${d}`;
  return d;
}

function waMeLink(whatsapp) {
  const digits = toWaDigits(whatsapp);
  return digits ? `https://wa.me/${digits}` : "";
}

function cell(value) {
  const v = String(value || "").trim();
  return v ? escapeHtml(v) : '<span class="empty">—</span>';
}

async function main() {
  const records = JSON.parse(await readFile(dataPath, "utf8"));
  if (!Array.isArray(records) || !records.length) {
    throw new Error("Empty contacts dataset");
  }

  await mkdir(outDir, { recursive: true });

  // Enrich with wa.me
  const rows = records.map((r) => {
    const whatsapp = String(r.whatsapp || "").trim();
    return {
      ...r,
      whatsapp,
      wa_me: waMeLink(whatsapp),
    };
  });

  // CSV (Excel-friendly UTF-8 BOM)
  const header = ["المدينة", "الاسم", "التخصص", "الهاتف", "واتساب", "رابط واتساب", "العنوان"];
  const csvLines = [
    header.join(","),
    ...rows.map((r) =>
      [r.city, r.name, r.specialty, r.phone, r.whatsapp, r.wa_me, r.address].map(csvEscape).join(","),
    ),
  ];
  await writeFile(csvPath, `\uFEFF${csvLines.join("\n")}\n`, "utf8");

  // Counts
  const byCity = {};
  const bySpec = {};
  for (const r of rows) {
    byCity[r.city] = (byCity[r.city] || 0) + 1;
    bySpec[r.specialty] = (bySpec[r.specialty] || 0) + 1;
  }
  const withWa = rows.filter((r) => r.whatsapp).length;

  const cities = [
    ...CITY_ORDER.filter((c) => byCity[c]),
    ...Object.keys(byCity).filter((c) => !CITY_ORDER.includes(c)).sort((a, b) => a.localeCompare(b, "ar")),
  ];

  let body = "";
  for (const city of cities) {
    const cityRows = rows
      .filter((r) => r.city === city)
      .sort((a, b) => {
        const sa = SPEC_ORDER.indexOf(a.specialty);
        const sb = SPEC_ORDER.indexOf(b.specialty);
        if (sa !== sb) return (sa === -1 ? 99 : sa) - (sb === -1 ? 99 : sb);
        return String(a.name).localeCompare(String(b.name), "ar");
      });

    body += `<h2>${escapeHtml(city)} <span class="count">(${cityRows.length})</span></h2>\n`;
    body += `<table><thead><tr>
      <th style="width:26%">الاسم</th>
      <th style="width:14%">التخصص</th>
      <th style="width:14%">الهاتف</th>
      <th style="width:14%">واتساب</th>
      <th>العنوان</th>
    </tr></thead><tbody>`;
    for (const r of cityRows) {
      const waCell = r.whatsapp
        ? `<td dir="ltr">${escapeHtml(r.whatsapp)}${r.wa_me ? `<div class="wa"><a href="${escapeHtml(r.wa_me)}">${escapeHtml(r.wa_me)}</a></div>` : ""}</td>`
        : `<td class="empty">—</td>`;
      body += `<tr>
        <td>${escapeHtml(r.name)}</td>
        <td>${escapeHtml(r.specialty)}</td>
        <td dir="ltr">${cell(r.phone)}</td>
        ${waCell}
        <td>${cell(r.address)}</td>
      </tr>`;
    }
    body += `</tbody></table>\n`;
  }

  const summaryRows = cities
    .map((c) => `<tr><td>${escapeHtml(c)}</td><td>${byCity[c]}</td></tr>`)
    .join("");
  const specRows = SPEC_ORDER.filter((s) => bySpec[s])
    .map((s) => `<tr><td>${escapeHtml(s)}</td><td>${bySpec[s]}</td></tr>`)
    .join("");

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>دليل تواصل العيادات والمراكز — فلسطين | ملامح</title>
  <style>
    @import url("https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;600;700;800&display=swap");
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Noto Sans Arabic", Tahoma, sans-serif; color: #0f172a; background: #fff; font-size: 10.5px; line-height: 1.5; }
    .page { padding: 6mm; }
    h1 { margin: 0 0 4px; font-size: 20px; font-weight: 800; color: #0a1628; }
    .sub { margin: 0 0 10px; color: #64748b; font-size: 10px; font-weight: 600; }
    .note { margin: 0 0 12px; padding: 8px 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; color: #475569; font-size: 10px; font-weight: 600; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
    .card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; }
    .card h3 { margin: 0 0 6px; font-size: 11px; font-weight: 800; }
    .card table { margin: 0; }
    h2 { margin: 14px 0 6px; padding: 6px 8px; background: #0a1628; color: #fff; border-radius: 6px; font-size: 12px; font-weight: 800; page-break-after: avoid; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 2px; page-break-inside: auto; }
    tr { page-break-inside: avoid; }
    th, td { border: 1px solid #e2e8f0; padding: 5px 6px; vertical-align: top; text-align: right; }
    th { background: #f1f5f9; font-size: 9.5px; font-weight: 800; color: #334155; }
    td { font-weight: 600; }
    .empty { color: #94a3b8; font-weight: 500; }
    .count { color: #94a3b8; font-weight: 700; font-size: 10px; }
    .wa { margin-top: 2px; font-size: 8.5px; font-weight: 600; }
    .wa a { color: #059669; text-decoration: none; }
    footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #e2e8f0; color: #94a3b8; font-size: 9.5px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="page">
    <h1>دليل تواصل العيادات والمراكز — فلسطين</h1>
    <p class="sub">ملامح.ps · مصادر علنية (يلو بيجز، مواقع عيادات، خرائط، أدلة طبية وشبكات تأمين) · كانون الأول 2026</p>
    <p class="note">
      الخانات الفارغة تعني أن الرقم أو العنوان لم يُعثر عليه بمصدر موثوق — لم تُختلق بيانات.
      عمود واتساب = رقم جوال مناسب لـ wa.me عند توفره. إجمالي السجلات: <strong>${rows.length}</strong> · منها بواتساب: <strong>${withWa}</strong>.
    </p>
    <div class="grid">
      <div class="card">
        <h3>حسب المدينة (أكثر ← أقل تغطية في هذا الملف)</h3>
        <table><thead><tr><th>المدينة</th><th>العدد</th></tr></thead><tbody>
          ${[...cities].sort((a, b) => byCity[b] - byCity[a]).map((c) => `<tr><td>${escapeHtml(c)}</td><td>${byCity[c]}</td></tr>`).join("")}
        </tbody></table>
      </div>
      <div class="card">
        <h3>حسب التخصص</h3>
        <table><thead><tr><th>التخصص</th><th>العدد</th></tr></thead><tbody>${specRows}</tbody></table>
        <p style="margin:8px 0 0;color:#64748b;font-size:9.5px;">تغطية أعلى عادةً في رام الله / نابلس / الخليل / بيت لحم؛ أقل في طوباس وسلفيت ورفح ضمن المصادر العلنية الحالية.</p>
      </div>
    </div>
    ${body}
    <footer>للاستخدام الداخلي في تواصل ملامح · يُفضّل التحقق قبل الاتصال · ملف CSV مرفق يحوي روابط wa.me جاهزة.</footer>
  </div>
</body>
</html>`;

  await writeFile(htmlPath, html, "utf8");

  let playwright;
  try {
    playwright = await import("playwright");
  } catch {
    console.error("Playwright غير مثبت. شغّل: npx playwright install chromium");
    process.exit(1);
  }

  const browser = await playwright.chromium.launch();
  const page = await browser.newPage();
  await page.goto(`file:///${htmlPath.replace(/\\/g, "/")}`, { waitUntil: "networkidle" });
  await page.pdf({
    path: pdfPath,
    format: "A4",
    printBackground: true,
    margin: { top: "8mm", bottom: "8mm", left: "7mm", right: "7mm" },
  });
  await browser.close();

  console.log(`Records: ${rows.length} (WhatsApp: ${withWa})`);
  console.log(`CSV: ${csvPath}`);
  console.log(`HTML: ${htmlPath}`);
  console.log(`PDF: ${pdfPath}`);
  console.log("By city:", Object.fromEntries([...cities].sort((a, b) => byCity[b] - byCity[a]).map((c) => [c, byCity[c]])));
  console.log("By specialty:", bySpec);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
