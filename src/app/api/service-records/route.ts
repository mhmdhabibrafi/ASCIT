import { NextRequest, NextResponse } from "next/server";
import { forbidden, hasSessionPermission, requireSession, requestIp } from "@/lib/api";
import { Permission } from "@/lib/permissions";
import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const recordTypes = new Set(["PREVENTIVE", "CORRECTIVE"]);
const recordStatuses = new Set(["TERJADWAL", "SEDANG_DIKERJAKAN", "SELESAI", "DIBATALKAN"]);

function parseRecordDate(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) && date.toISOString().slice(0, 10) !== value) return undefined;
  return date;
}

function validateRecordDates(type: string, status: string, scheduledDate: Date | null, completedDate: Date | null) {
  if (type === "PREVENTIVE" && !scheduledDate) return "Tanggal jadwal preventive wajib diisi.";
  if (status === "SELESAI" && !completedDate) return "Tanggal selesai wajib diisi saat status Selesai.";
  if (status !== "SELESAI" && completedDate) return "Tanggal selesai hanya boleh diisi saat status Selesai.";
  if (scheduledDate && completedDate && completedDate < scheduledDate) return "Tanggal selesai tidak boleh sebelum tanggal jadwal.";
  return null;
}

export async function GET() {
  const { session, response } = await requireSession();
  if (response) return response;
  if (!hasSessionPermission(session, Permission.MAINTENANCE_READ)) return forbidden();

  try {
    const records = await prisma.serviceRecord.findMany({
      include: {
        asset: { include: { unit: true, room: true } },
        createdBy: {
          select: { name: true, email: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json({ data: records });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memuat data." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { session, response } = await requireSession();
  if (response) return response;
  if (!hasSessionPermission(session, Permission.MAINTENANCE_CREATE)) return forbidden();

  try {
    const body = await req.json();
    if (!body.assetId || !body.type) {
      return NextResponse.json({ error: "Asset ID dan tipe perbaikan wajib diisi." }, { status: 400 });
    }
    if (!recordTypes.has(body.type) || (body.status && !recordStatuses.has(body.status))) {
      return NextResponse.json({ error: "Jenis atau status service record tidak valid." }, { status: 400 });
    }
    const status = body.status || "TERJADWAL";
    const scheduledDate = parseRecordDate(body.scheduledDate);
    const completedDate = parseRecordDate(body.completedDate);
    if (scheduledDate === undefined || completedDate === undefined) {
      return NextResponse.json({ error: "Format tanggal tidak valid." }, { status: 400 });
    }
    const dateError = validateRecordDates(body.type, status, scheduledDate, completedDate);
    if (dateError) return NextResponse.json({ error: dateError }, { status: 400 });
    const asset = await prisma.asset.findFirst({
      where: { id: body.assetId, assetType: "IT", deletedAt: null },
      select: { id: true }
    });
    if (!asset) return NextResponse.json({ error: "Aset IT tidak ditemukan." }, { status: 404 });
    const cost = body.cost === undefined || body.cost === null || body.cost === "" ? 0 : Number(body.cost);
    if (!Number.isFinite(cost) || cost < 0) return NextResponse.json({ error: "Biaya servis harus angka nol atau lebih." }, { status: 400 });

    const record = await prisma.serviceRecord.create({
      data: {
        assetId: body.assetId,
        type: body.type,
        status,
        scheduledDate,
        completedDate,
        technicianName: body.technicianName || null,
        symptoms: body.symptoms || null,
        actionTaken: body.actionTaken || null,
        replacedComponents: body.replacedComponents || null,
        cost,
        notes: body.notes || null,
        createdById: session.user.id
      },
      include: { asset: true }
    });

    await createAuditLog({
      session,
      action: "CREATE_SERVICE_RECORD",
      module: "Service Record",
      description: `Service record untuk ${record.asset.assetCode} dibuat.`,
      ipAddress: requestIp(req)
    });

    return NextResponse.json({ data: record }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal membuat service record." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const { session, response } = await requireSession();
  if (response) return response;
  if (!hasSessionPermission(session, Permission.MAINTENANCE_UPDATE)) return forbidden();

  try {
    const body = await req.json();
    if (!body.id) return NextResponse.json({ error: "ID service record wajib diisi." }, { status: 400 });
    if (body.cost !== undefined && (!Number.isFinite(Number(body.cost)) || Number(body.cost) < 0 || body.cost === "" || body.cost === null)) {
      return NextResponse.json({ error: "Biaya servis harus angka nol atau lebih." }, { status: 400 });
    }

    const existing = await prisma.serviceRecord.findUnique({ where: { id: body.id } });
    if (!existing) return NextResponse.json({ error: "Service record tidak ditemukan." }, { status: 404 });
    if (body.status !== undefined && !recordStatuses.has(body.status)) {
      return NextResponse.json({ error: "Status service record tidak valid." }, { status: 400 });
    }
    const scheduledDate = body.scheduledDate === undefined ? existing.scheduledDate : parseRecordDate(body.scheduledDate);
    const completedDate = body.completedDate === undefined ? existing.completedDate : parseRecordDate(body.completedDate);
    if (scheduledDate === undefined || completedDate === undefined) {
      return NextResponse.json({ error: "Format tanggal tidak valid." }, { status: 400 });
    }
    const status = body.status ?? existing.status;
    const scheduledDateChanged = scheduledDate?.getTime() !== existing.scheduledDate?.getTime();
    const completedDateChanged = completedDate?.getTime() !== existing.completedDate?.getTime();
    const workflowChanged = status !== existing.status || scheduledDateChanged || completedDateChanged;
    if (workflowChanged) {
      const dateError = validateRecordDates(existing.type, status, scheduledDate, completedDate);
      if (dateError) return NextResponse.json({ error: dateError }, { status: 400 });
    }

    const data: Record<string, unknown> = {};
    if (status !== existing.status) data.status = status;
    if (body.technicianName !== undefined) data.technicianName = body.technicianName || null;
    if (body.symptoms !== undefined) data.symptoms = body.symptoms || null;
    if (body.actionTaken !== undefined) data.actionTaken = body.actionTaken || null;
    if (body.replacedComponents !== undefined) data.replacedComponents = body.replacedComponents || null;
    if (body.cost !== undefined) data.cost = Number(body.cost);
    if (body.notes !== undefined) data.notes = body.notes || null;
    if (scheduledDateChanged) data.scheduledDate = scheduledDate;
    if (completedDateChanged) data.completedDate = completedDate;

    const record = await prisma.serviceRecord.update({
      where: { id: body.id, ...(workflowChanged ? { updatedAt: existing.updatedAt } : {}) },
      data,
      include: { asset: true }
    });

    await createAuditLog({
      session,
      action: "UPDATE_SERVICE_RECORD",
      module: "Service Record",
      description: `Service record untuk ${record.asset.assetCode} diperbarui.`,
      ipAddress: requestIp(req)
    });

    return NextResponse.json({ data: record });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Record sudah berubah. Muat ulang sebelum mengedit status atau tanggal." }, { status: 409 });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memperbarui service record." }, { status: 500 });
  }
}
