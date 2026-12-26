import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import type { Prisma } from "@prisma/client";
import { forbidden, hasSessionPermission, requireSession, requestIp } from "@/lib/api";
import { Permission } from "@/lib/permissions";
import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { formatPreventiveDate, preventiveCoverageLabels, preventiveCoveragePeriod } from "@/lib/preventive-coverage";
import { formatCurrency, formatDate, formatDateTime, humanizeEnum, toCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";
const MAX_REPORT_ROWS = 20_000;

async function buildExcelWorkbook({
  rows,
  columns,
  title,
  subtitle,
  columnWidths = {}
}: {
  rows: Array<Record<string, unknown>>;
  columns: Array<[string, string]>;
  title: string;
  subtitle?: string;
  columnWidths?: Record<string, number>;
}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ASCIT";
  workbook.created = new Date();
  const tableBorder = {
    top: { style: "thin", color: { argb: "FF94A3B8" } },
    left: { style: "thin", color: { argb: "FF94A3B8" } },
    bottom: { style: "thin", color: { argb: "FF94A3B8" } },
    right: { style: "thin", color: { argb: "FF94A3B8" } }
  } as const;
  const headerBorder = {
    top: { style: "thin", color: { argb: "FF075985" } },
    left: { style: "thin", color: { argb: "FF075985" } },
    bottom: { style: "thin", color: { argb: "FF075985" } },
    right: { style: "thin", color: { argb: "FF075985" } }
  } as const;

  const worksheet = workbook.addWorksheet("Data", {
    views: [{ state: "frozen", ySplit: 4 }],
    pageSetup: {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      margins: { left: 0.25, right: 0.25, top: 0.35, bottom: 0.35, header: 0.2, footer: 0.2 }
    }
  });
  worksheet.properties.defaultRowHeight = 22;

  worksheet.mergeCells(1, 1, 1, columns.length);
  worksheet.mergeCells(2, 1, 2, columns.length);
  worksheet.getRow(1).height = 30;
  worksheet.getRow(2).height = 24;
  worksheet.getRow(3).height = 8;

  const titleCell = worksheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { bold: true, size: 18, color: { argb: "FF075985" } };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0F2FE" } };
  titleCell.border = tableBorder;

  const subtitleCell = worksheet.getCell(2, 1);
  subtitleCell.value = subtitle || `Dicetak ${formatDateTime(new Date())}`;
  subtitleCell.font = { size: 10, color: { argb: "FF475569" } };
  subtitleCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  subtitleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
  subtitleCell.border = tableBorder;

  worksheet.addRow([]);
  const headerRow = worksheet.addRow(columns.map(([, label]) => label));
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F6FA8" } };
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = headerBorder;
  });

  rows.forEach((row) => {
    worksheet.addRow(columns.map(([key]) => (key === "no" ? Number(row[key] || 0) : String(row[key] ?? "-") || "-")));
  });

  columns.forEach(([key], index) => {
    const column = worksheet.getColumn(index + 1);
    column.width = columnWidths[key] || 18;
    if (key !== "no") column.numFmt = "@";
  });

  for (let rowNumber = 5; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    row.height = 24;
    for (let columnNumber = 1; columnNumber <= columns.length; columnNumber += 1) {
      const key = columns[columnNumber - 1]?.[0];
      const cell = row.getCell(columnNumber);
      cell.alignment = { horizontal: key === "no" ? "center" : "left", vertical: "middle", wrapText: true };
      cell.border = tableBorder;
      if (key !== "no") cell.numFmt = "@";
      if (rowNumber % 2 === 0) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }
    }
  }

  worksheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4, column: columns.length }
  };

  return workbook.xlsx.writeBuffer();
}

export async function GET(request: NextRequest) {
  const { session, response } = await requireSession();
  if (response) return response;

  try {
    const params = request.nextUrl.searchParams;
    const type = params.get("type") || "assets";
  const unitId = params.get("unitId") || undefined;
  const categoryId = params.get("categoryId") || undefined;
  const segmentId = params.get("segmentId") || undefined;
  const roomId = params.get("roomId") || undefined;
  const lifecycleStatus = params.get("lifecycleStatus") || undefined;
  const search = params.get("search")?.trim();
  const conditionStatus = params.get("conditionStatus") || undefined;
  const assetType: "IT" | "VENDOR" = params.get("assetType") === "VENDOR" ? "VENDOR" : "IT";
  const format = params.get("format") || "json";
  const year = Number(params.get("year") || new Date().getFullYear());
  const previewOnly = params.get("preview") === "1" && format === "json";
  const isExport = format === "csv" || format === "excel" || format === "xlsx" || format === "xls";
  if (type === "preventive" && (!Number.isInteger(year) || year < 2000 || year > 2100)) {
    return NextResponse.json({ error: "Tahun laporan preventive tidak valid." }, { status: 400 });
  }

  // Permission checks
  let allowed = false;
  if (type === "assets") {
    allowed = hasSessionPermission(session, isExport ? Permission.ASSET_EXPORT : Permission.ASSET_READ) ||
              hasSessionPermission(session, isExport ? Permission.REPORT_EXPORT : Permission.REPORT_READ);
  } else if (type === "mutations") {
    allowed = isExport ? hasSessionPermission(session, Permission.REPORT_EXPORT) :
              hasSessionPermission(session, Permission.MUTATION_READ) || hasSessionPermission(session, Permission.REPORT_READ);
  } else if (type === "services" || type === "preventive") {
    allowed = isExport ? hasSessionPermission(session, Permission.REPORT_EXPORT) :
              hasSessionPermission(session, Permission.MAINTENANCE_READ) || hasSessionPermission(session, Permission.REPAIR_READ) || hasSessionPermission(session, Permission.REPORT_READ);
  } else if (type === "preventive-coverage") {
    allowed = hasSessionPermission(session, isExport ? Permission.REPORT_EXPORT : Permission.REPORT_READ) ||
              (!isExport && hasSessionPermission(session, Permission.MAINTENANCE_READ));
  } else {
    allowed = hasSessionPermission(session, isExport ? Permission.REPORT_EXPORT : Permission.REPORT_READ);
  }

  if (!allowed) {
    return forbidden();
  }

  let rows: Array<Record<string, unknown>> = [];
  let columns: Array<[string, string]> = [];
  let excelColumnWidths: Record<string, number> = {};
  let totalRows: number | undefined;
  let coveragePeriod: string | undefined;
  const segment = segmentId ? await prisma.segment.findUnique({ where: { id: segmentId }, select: { name: true } }) : null;
  const segmentOctet = segment?.name.match(/\d+/)?.[0];
  const assetWhere: Prisma.AssetWhereInput = {
    assetType,
    deletedAt: null,
    ...(unitId ? { unitId } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(roomId ? { roomId } : {}),
    ...(segmentId ? segmentOctet ? { ipAddress: { startsWith: `192.168.${Number(segmentOctet)}.` } } : { segmentId } : {}),
    ...(conditionStatus ? { conditionStatus: conditionStatus as never } : {}),
    ...(lifecycleStatus ? { lifecycleStatus: lifecycleStatus as never } : {}),
    ...(search ? { OR: [
      { assetCode: { contains: search, mode: "insensitive" } },
      { assetName: { contains: search, mode: "insensitive" } },
      { serialNumber: { contains: search, mode: "insensitive" } },
      { ipAddress: { contains: search, mode: "insensitive" } },
      { macAddress: { contains: search, mode: "insensitive" } },
      { qrToken: { contains: search, mode: "insensitive" } },
      { unit: { name: { contains: search, mode: "insensitive" } } },
      { room: { name: { contains: search, mode: "insensitive" } } }
    ] } : {})
  };

  if (type === "preventive-coverage") {
    const period = preventiveCoveragePeriod(params.get("startDate"), params.get("endDate"));
    const coverageStatus = params.get("coverageStatus") || "";
    if (!period) {
      return NextResponse.json({ error: "Isi tanggal mulai dan akhir yang valid. Tanggal akhir harus sama atau setelah tanggal mulai." }, { status: 400 });
    }
    if (coverageStatus && coverageStatus !== "completed" && coverageStatus !== "pending") {
      return NextResponse.json({ error: "Status preventive tidak valid." }, { status: 400 });
    }
    coveragePeriod = period.label;
    const { completed } = period;
    const where: Prisma.AssetWhereInput = {
      ...assetWhere,
      ...period.assets,
      ...(coverageStatus === "completed" ? { serviceRecords: { some: completed } } : {}),
      ...(coverageStatus === "pending" ? { serviceRecords: { none: completed } } : {})
    };
    totalRows = await prisma.asset.count({ where });
    if (!previewOnly && totalRows > MAX_REPORT_ROWS) return NextResponse.json({ error: `Laporan melebihi ${MAX_REPORT_ROWS} baris. Persempit filter sebelum mengekspor.` }, { status: 413 });
    const assets = await prisma.asset.findMany({
      where,
      select: {
        assetCode: true,
        assetName: true,
        category: { select: { name: true } },
        unit: { select: { name: true } },
        room: { select: { name: true } },
        serviceRecords: {
          where: completed,
          orderBy: { completedDate: "desc" },
          take: 1,
          select: { completedDate: true }
        }
      },
      orderBy: { assetCode: "asc" },
      ...(previewOnly ? { take: 10 } : {})
    });
    rows = assets.map((asset) => {
      const date = asset.serviceRecords[0]?.completedDate;
      return {
        kode: asset.assetCode,
        aset: asset.assetName,
        kategori: asset.category?.name,
        unit: asset.unit?.name,
        ruangan: asset.room?.name,
        status: date ? preventiveCoverageLabels.completed : preventiveCoverageLabels.pending,
        selesai: date ? formatPreventiveDate(date) : "—",
        periode: coveragePeriod
      };
    });
    columns = [
      ["kode", "Kode Aset"], ["aset", "Aset"], ["kategori", "Kategori"], ["unit", "Unit"],
      ["ruangan", "Ruangan"], ["status", "Status Preventive"], ["selesai", "Terakhir Selesai dalam Periode"]
    ];
    if (isExport || previewOnly) columns.push(["periode", "Periode"]);
  } else if (type === "preventive") {
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year + 1, 0, 1));
    const inYear = { gte: start, lt: end };
    const where: Prisma.ServiceRecordWhereInput = {
      type: "PREVENTIVE",
      asset: { ...assetWhere, assetType: "IT" },
      OR: [{ scheduledDate: inYear }, { status: "SELESAI", completedDate: inYear }]
    };
    const recordCount = await prisma.serviceRecord.count({ where });
    if (recordCount > MAX_REPORT_ROWS) return NextResponse.json({ error: `Laporan melebihi ${MAX_REPORT_ROWS} record. Persempit filter sebelum mengekspor.` }, { status: 413 });
    const records = await prisma.serviceRecord.findMany({
      where,
      select: { assetId: true, status: true, scheduledDate: true, completedDate: true, asset: { select: { assetCode: true, assetName: true, unit: { select: { name: true } } } } }
    });
    const monthly = new Map<string, { bulan: string; kode: string; aset: string; unit: string; dijadwalkan: number; selesai: number }>();
    for (const record of records) {
      for (const [date, field] of [[record.scheduledDate, "dijadwalkan"], [record.status === "SELESAI" ? record.completedDate : null, "selesai"]] as const) {
        if (!date || date < start || date >= end) continue;
        const month = date.toISOString().slice(0, 7);
        const key = `${month}:${record.assetId}`;
        if (!monthly.has(key)) monthly.set(key, {
          bulan: new Date(`${month}-01T00:00:00.000Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }),
          kode: record.asset.assetCode,
          aset: record.asset.assetName,
          unit: record.asset.unit?.name || "-",
          dijadwalkan: 0,
          selesai: 0
        });
        monthly.get(key)![field] += 1;
      }
    }
    const monthlyRows = [...monthly.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, value]) => value);
    totalRows = monthlyRows.length;
    rows = previewOnly ? monthlyRows.slice(0, 10) : monthlyRows;
    columns = [["bulan", "Bulan"], ["kode", "Kode Aset"], ["aset", "Perangkat"], ["unit", "Unit"], ["dijadwalkan", "Dijadwalkan"], ["selesai", "Selesai"]];
  } else if (type === "services") {
    const where = { asset: { ...assetWhere, assetType: "IT" as const } };
    totalRows = await prisma.serviceRecord.count({ where });
    if (!previewOnly && totalRows > MAX_REPORT_ROWS) return NextResponse.json({ error: `Laporan melebihi ${MAX_REPORT_ROWS} baris. Persempit filter sebelum mengekspor.` }, { status: 413 });
    const records = await prisma.serviceRecord.findMany({
      where,
      include: { asset: { include: { unit: true } } },
      orderBy: { completedDate: "desc" },
      ...(previewOnly ? { take: 10 } : {})
    });
    rows = records.map((item) => ({
      jenis: humanizeEnum(item.type),
      status: humanizeEnum(item.status),
      jadwal: item.scheduledDate ? formatDate(item.scheduledDate) : "-",
      selesai: item.completedDate ? formatDate(item.completedDate) : "-",
      kode: item.asset.assetCode,
      aset: item.asset.assetName,
      unit: item.asset.unit?.name || "-",
      teknisi: item.technicianName,
      hasil: item.type === "PREVENTIVE" ? (item.notes || item.actionTaken || "-") : (item.actionTaken || item.notes || "-"),
      biaya: formatCurrency((item.cost || 0).toString())
    }));
    columns = [
      ["jenis", "Jenis"],
      ["status", "Status"],
      ["jadwal", "Tanggal Jadwal"],
      ["selesai", "Tanggal Selesai"],
      ["kode", "Kode Aset"],
      ["aset", "Aset"],
      ["unit", "Unit"],
      ["teknisi", "Teknisi"],
      ["hasil", "Hasil"],
      ["biaya", "Biaya"]
    ];
  } else if (type === "mutations") {
    const where = { asset: { ...assetWhere, assetType: "IT" as const } };
    totalRows = await prisma.assetMutation.count({ where });
    if (!previewOnly && totalRows > MAX_REPORT_ROWS) return NextResponse.json({ error: `Laporan melebihi ${MAX_REPORT_ROWS} baris. Persempit filter sebelum mengekspor.` }, { status: 413 });
    const records = await prisma.assetMutation.findMany({
      where,
      include: { asset: true, fromUnit: true, toUnit: true, fromRoom: true, toRoom: true },
      orderBy: { mutationDate: "desc" },
      ...(previewOnly ? { take: 10 } : {})
    });
    rows = records.map((item) => ({
      tanggal: formatDate(item.mutationDate),
      kode: item.asset.assetCode,
      aset: item.asset.assetName,
      dari: `${item.fromUnit.name} / ${item.fromRoom.name}`,
      tujuan: `${item.toUnit.name} / ${item.toRoom.name}`,
      status: humanizeEnum(item.approvalStatus),
      alasan: item.reason
    }));
    columns = [
      ["tanggal", "Tanggal"],
      ["kode", "Kode Aset"],
      ["aset", "Aset"],
      ["dari", "Dari"],
      ["tujuan", "Tujuan"],
      ["status", "Status"],
      ["alasan", "Alasan"]
    ];
  } else if (type === "ai") {
    const where = { asset: { ...assetWhere, assetType: "IT" as const } };
    if (previewOnly) totalRows = Math.min(200, await prisma.aiAssetRecommendation.count({ where }));
    const records = await prisma.aiAssetRecommendation.findMany({
      where,
      include: { asset: { include: { unit: true, category: true } }, run: true },
      orderBy: { score: "desc" },
      take: previewOnly ? 10 : 200
    });
    rows = records.map((item) => ({
      kode: item.asset.assetCode,
      aset: item.asset.assetName,
      unit: item.asset.unit?.name || "-",
      kategori: item.asset.category?.name || "-",
      skor: item.score,
      status: humanizeEnum(item.scoreStatus),
      rekomendasi: item.recommendation,
      alasan: item.reason,
      tahun: item.run.year
    }));
    columns = [
      ["kode", "Kode Aset"],
      ["aset", "Aset"],
      ["unit", "Unit"],
      ["kategori", "Kategori"],
      ["skor", "Skor"],
      ["status", "Status"],
      ["rekomendasi", "Rekomendasi"],
      ["alasan", "Alasan"],
      ["tahun", "Tahun"]
    ];
  } else {
    totalRows = await prisma.asset.count({ where: assetWhere });
    if (!previewOnly && totalRows > MAX_REPORT_ROWS) return NextResponse.json({ error: `Laporan melebihi ${MAX_REPORT_ROWS} baris. Persempit filter sebelum mengekspor.` }, { status: 413 });
    const assets = await prisma.asset.findMany({
      where: assetWhere,
      include: {
        category: true,
        segment: true,
        brand: true,
        vendor: true,
        unit: true,
        room: true,
        responsibleUser: { select: { name: true, email: true } },
        aiRecommendations: {
          orderBy: { createdAt: "desc" },
          take: 1
        }
      },
      orderBy: { assetCode: "asc" },
      ...(previewOnly ? { take: 10 } : {})
    });
    rows = assets.map((asset, index) => {
      const condition = humanizeEnum(asset.conditionStatus || "");
      const riskScore = asset.aiRecommendations?.[0]?.score ?? "-";
      
      let warrantyStr = "-";
      if (asset.warrantyEndDate) {
         const endDate = new Date(asset.warrantyEndDate);
         const isExpired = endDate < new Date();
         warrantyStr = isExpired ? "Habis" : "Aktif (" + formatDate(endDate) + ")";
      }

      return {
        no: index + 1,
        assetCode: asset.assetCode,
        namaBarang: asset.assetName,
        jenisBarang: asset.category?.name || "-",
        segment: asset.segment?.name || "-",
        brand: asset.brand?.name || "-",
        model: asset.model || "-",
        serialNumber: asset.serialNumber || "-",
        vendor: asset.vendor?.name || "-",
        unit: asset.unit?.name || "-",
        ruangan: asset.room?.name || "-",
        penanggungJawab: asset.responsibleUser?.name || "-",
        emailPenanggungJawab: asset.responsibleUser?.email || "-",
        ipAddress: asset.ipAddress || "-",
        macAddress: asset.macAddress || "-",
        operatingSystem: asset.operatingSystem || "-",
        processor: asset.processor || "-",
        ram: asset.ram || "-",
        storage: asset.storage || "-",
        tanggalPembelian: asset.purchaseDate ? formatDate(asset.purchaseDate) : "-",
        hargaPembelian: Number(asset.purchasePrice) > 0 ? formatCurrency(asset.purchasePrice.toString()) : "-",
        nomorInvoice: asset.invoiceNumber || "-",
        mulaiGaransi: asset.warrantyStartDate ? formatDate(asset.warrantyStartDate) : "-",
        akhirGaransi: asset.warrantyEndDate ? formatDate(asset.warrantyEndDate) : "-",
        statusGaransi: warrantyStr,
        kondisi: condition,
        lifecycle: humanizeEnum(asset.lifecycleStatus),
        skorRisiko: riskScore,
        catatan: asset.notes || "-",
        dibuat: formatDateTime(asset.createdAt),
        diperbarui: formatDateTime(asset.updatedAt)
      };
    });
    columns = [
      ["no", "No"],
      ["assetCode", "Kode Aset"],
      ["namaBarang", "Nama Aset"],
      ["jenisBarang", "Kategori"],
      ["segment", "Segmen"],
      ["brand", "Merek"],
      ["model", "Model"],
      ["serialNumber", "Serial Number"],
      ["vendor", "Vendor"],
      ["unit", "Unit"],
      ["ruangan", "Ruangan"],
      ["penanggungJawab", "Penanggung Jawab"],
      ["emailPenanggungJawab", "Email Penanggung Jawab"],
      ["ipAddress", "IP Address"],
      ["macAddress", "Mac Address"],
      ["operatingSystem", "Sistem Operasi"],
      ["processor", "Prosesor"],
      ["ram", "RAM"],
      ["storage", "Penyimpanan"],
      ["tanggalPembelian", "Tanggal Pembelian"],
      ["hargaPembelian", "Harga Pembelian"],
      ["nomorInvoice", "Nomor Invoice"],
      ["mulaiGaransi", "Mulai Garansi"],
      ["akhirGaransi", "Akhir Garansi"],
      ["statusGaransi", "Status Garansi"],
      ["kondisi", "Kondisi"],
      ["lifecycle", "Status Lifecycle"],
      ["skorRisiko", "Skor Risiko"],
      ["catatan", "Catatan"],
      ["dibuat", "Dibuat"],
      ["diperbarui", "Diperbarui"]
    ];
    excelColumnWidths = {
      no: 6,
      assetCode: 18,
      namaBarang: 30,
      jenisBarang: 20,
      segment: 18,
      brand: 18,
      model: 20,
      serialNumber: 20,
      vendor: 24,
      unit: 22,
      ruangan: 22,
      penanggungJawab: 24,
      emailPenanggungJawab: 28,
      ipAddress: 16,
      macAddress: 20,
      operatingSystem: 22,
      processor: 24,
      ram: 14,
      storage: 18,
      tanggalPembelian: 18,
      hargaPembelian: 20,
      nomorInvoice: 20,
      mulaiGaransi: 18,
      akhirGaransi: 18,
      kondisi: 16,
      lifecycle: 20,
      skorRisiko: 8,
      statusGaransi: 24,
      catatan: 36,
      dibuat: 22,
      diperbarui: 22
    };
  }
  await createAuditLog({
      session,
      action: isExport ? "EXPORT_REPORT" : "VIEW_REPORT",
      module: "Laporan",
      description: `Laporan ${type} ${isExport ? "diekspor" : "dibuka"}.`,
      ipAddress: requestIp(request)
    });

    if (format === "excel" || format === "xlsx" || format === "xls") {
      const buffer = await buildExcelWorkbook({
          rows,
          columns,
          title: coveragePeriod ? "Laporan Preventive Maintenance" : type === "assets" ? `Data Aset ${assetType === "VENDOR" ? "Vendor" : "IT"}` : `Laporan ${humanizeEnum(type)}`,
          subtitle: coveragePeriod || (type === "assets" ? `Data lengkap inventaris aset ${assetType === "VENDOR" ? "vendor" : "IT"}. Dicetak ${formatDateTime(new Date())}.` : undefined),
          columnWidths: excelColumnWidths
      });
      return new NextResponse(Buffer.from(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="ascit-${type}${type === "assets" && assetType === "VENDOR" ? "-vendor" : ""}.xlsx"`
        }
      });
    }

    if (format === "csv") {
      return new NextResponse(toCsv(rows, columns), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="ascit-${type}${type === "assets" && assetType === "VENDOR" ? "-vendor" : ""}.csv"`
        }
      });
    }

    return NextResponse.json({ rows, columns, ...(previewOnly ? { totalRows, maxRows: MAX_REPORT_ROWS } : {}) });
  } catch (error) {
    return NextResponse.json({ error: "Terjadi kesalahan internal server" }, { status: 500 });
  }
}
