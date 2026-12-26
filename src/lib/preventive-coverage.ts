import type { Prisma } from "@prisma/client";

export const preventiveCategoryNames = ["komputer pc", "komputer", "printer", "laptop"];

export const preventiveCoverageLabels = {
  completed: "Sudah preventive",
  pending: "Belum preventive"
};

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeZone: "Asia/Jakarta"
});

export function formatPreventiveDate(date: Date | string) {
  return dateFormatter.format(typeof date === "string" ? new Date(date) : date);
}
export function preventiveCoveragePeriod(startDate: string | null, endDate: string | null) {
  const parseDay = (value: string | null) => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const utcDay = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(utcDay.getTime()) && utcDay.toISOString().slice(0, 10) === value
      ? new Date(`${value}T00:00:00+07:00`)
      : null;
  };
  const start = parseDay(startDate);
  const end = parseDay(endDate);
  if (!start || !end || start > end) return null;
  const completed: Prisma.ServiceRecordWhereInput = {
    type: "PREVENTIVE",
    status: "SELESAI",
    completedDate: { gte: start, lt: new Date(end.getTime() + 86_400_000) }
  };
  const assets: Prisma.AssetWhereInput = {
    deletedAt: null,
    assetType: "IT",
    category: { name: { in: preventiveCategoryNames, mode: "insensitive" } }
  };
  return { completed, assets, label: `${formatPreventiveDate(start)} – ${formatPreventiveDate(end)}` };
}

const months = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];
const monthPattern = months.map((month) => `(?:${month}|${month.slice(0, 3)})`).join("|");

export function preventiveQuestionPeriod(question: string) {
  const datePattern = new RegExp(`\\b(\\d{4}-\\d{2}-\\d{2}|(\\d{1,2})\\s+(${monthPattern})(?:\\s+(\\d{4}))?)\\b`, "gi");
  const matches = [...question.matchAll(datePattern)];
  if (matches.length) {
    if (matches.length !== 2) return null;
    const lastYear = matches[1][4] || (/^\d{4}-/.test(matches[1][1]) ? matches[1][1].slice(0, 4) : "");
    const [start, end] = matches.map(([, date, day, month, year]) =>
      month ? `${year || lastYear}-${String(months.findIndex((name) => name.startsWith(month.toLowerCase().slice(0, 3))) + 1).padStart(2, "0")}-${day.padStart(2, "0")}` : date
    );
    return preventiveCoveragePeriod(start, end);
  }
  if (new RegExp(`\\b(?:${monthPattern})\\b`, "i").test(question)) return null;
  const annual = [...question.matchAll(/\b(?:tahun|periode)\s+((?:19|20|21)\d{2})\b/gi)];
  const year = annual.length === 1 ? annual[0][1] : /\btahun ini\b/i.test(question)
    ? new Intl.DateTimeFormat("id-ID", { year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date())
    : null;
  return year ? preventiveCoveragePeriod(`${year}-01-01`, `${year}-12-31`) : null;
}
