import { NextRequest, NextResponse } from "next/server";
import { forbidden, hasSessionPermission, requireSession, requestIp, validateRoomInUnit } from "@/lib/api";
import { Permission } from "@/lib/permissions";
import { createAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { normalizeSystemSettings, type SystemOperationSettings } from "@/lib/system-settings";

export const dynamic = "force-dynamic";

const include = {
  asset: true,
  fromUnit: true,
  fromRoom: true,
  toUnit: true,
  toRoom: true,
  oldResponsibleUser: { select: { id: true, name: true } },
  newResponsibleUser: { select: { id: true, name: true } },
  approvedBy: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } }
};

export async function GET() {
  const { session, response } = await requireSession();
  if (response) return response;
  if (!hasSessionPermission(session, Permission.MUTATION_READ) && !hasSessionPermission(session, Permission.MUTATION_CREATE)) return forbidden();

  try {
    const data = await prisma.assetMutation.findMany({
      where: hasSessionPermission(session, Permission.MUTATION_READ) ? undefined : { createdById: session.user.id },
      include,
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json({ data });
  } catch (error) {
    return NextResponse.json({ error: "Terjadi kesalahan internal server" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const { session, response } = await requireSession();
  if (response) return response;
  if (!hasSessionPermission(session, Permission.MUTATION_CREATE)) return forbidden();

  const body = await request.json();
  if (body.mutationDate && isNaN(new Date(body.mutationDate).getTime())) {
    return NextResponse.json({ error: "Format mutationDate tidak valid." }, { status: 400 });
  }
  
  try {
    const asset = await prisma.asset.findUnique({ where: { id: body.assetId } });
    if (!asset || asset.deletedAt) return NextResponse.json({ error: "Aset tidak ditemukan." }, { status: 404 });
    if (!asset.unitId || !asset.roomId) {
      return NextResponse.json({ error: "Aset belum memiliki Unit atau Ruangan asal. Harap atur lokasi aset terlebih dahulu." }, { status: 400 });
    }
  if (!body.toUnitId || !body.toRoomId || !body.reason) {
    return NextResponse.json({ error: "Unit tujuan, ruangan tujuan, dan alasan wajib diisi." }, { status: 400 });
  }
  if (!(await validateRoomInUnit(body.toRoomId, body.toUnitId))) {
    return NextResponse.json({ error: "Ruangan tujuan tidak terdaftar pada unit tujuan." }, { status: 400 });
  }

  const fromUnitId = asset.unitId;
  const fromRoomId = asset.roomId;

  const setting = await prisma.systemSetting.findUnique({ where: { key: "operations" } });
  const requireApproval = normalizeSystemSettings({ operations: (setting?.value || {}) as SystemOperationSettings }).operations.requireMutationApproval;
  const approved = !requireApproval || hasSessionPermission(session, Permission.MUTATION_APPROVE);
  const mutation = await prisma.$transaction(async (tx) => {
    const mut = await tx.assetMutation.create({
      data: {
        assetId: asset.id,
        fromUnitId,
        fromRoomId,
        toUnitId: body.toUnitId,
        toRoomId: body.toRoomId,
        oldResponsibleUserId: asset.responsibleUserId,
        newResponsibleUserId: body.newResponsibleUserId || undefined,
        mutationDate: body.mutationDate ? new Date(body.mutationDate) : new Date(),
        reason: body.reason,
        approvalStatus: approved ? "DISETUJUI" : "MENUNGGU",
        approvedById: approved ? session.user.id : null,
        approvedAt: approved ? new Date() : null,
        createdById: session.user.id,
        notes: body.notes || undefined
      },
      include
    });

    if (approved) await tx.asset.update({
      where: { id: asset.id, deletedAt: null },
      data: {
        unitId: body.toUnitId,
        roomId: body.toRoomId,
        responsibleUserId: body.newResponsibleUserId || asset.responsibleUserId,
        lifecycleStatus: "DIPINDAHKAN",
        lifecycleLogs: {
          create: {
            status: "DIPINDAHKAN",
            description: `Mutasi: ${body.reason}`,
            createdById: session.user.id
          }
        }
      }
    });

    return mut;
  });

  await createAuditLog({
    session,
    action: "CREATE_MUTATION",
    module: "Mutasi Aset",
    description: `Mutasi ${asset.assetCode} ${approved ? "disetujui" : "menunggu persetujuan"}.`,
    ipAddress: requestIp(request)
  });

    return NextResponse.json({ data: mutation }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Terjadi kesalahan internal server" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const { session, response } = await requireSession();
  if (response) return response;
  const body = await request.json();
  if (!body.id || !["approve", "reject", "cancel", "complete", "edit"].includes(body.action)) {
    return NextResponse.json({ error: "Aksi mutasi tidak valid." }, { status: 400 });
  }
  const mutation = await prisma.assetMutation.findUnique({ where: { id: body.id }, include: { asset: true } });
  if (!mutation) return NextResponse.json({ error: "Mutasi tidak ditemukan." }, { status: 404 });
  const canApprove = hasSessionPermission(session, Permission.MUTATION_APPROVE);
  const ownPending = mutation.createdById === session.user.id && hasSessionPermission(session, Permission.MUTATION_CREATE) && mutation.approvalStatus === "MENUNGGU";
  if (body.action === "approve" || body.action === "reject") {
    if (!canApprove) return forbidden();
  } else if (body.action === "edit" || body.action === "cancel") {
    if (!canApprove && !ownPending) return forbidden();
  } else if (!canApprove && !(hasSessionPermission(session, Permission.MUTATION_CREATE) && mutation.createdById === session.user.id)) return forbidden();

  if (body.action === "edit") {
    if (mutation.approvalStatus !== "MENUNGGU") return NextResponse.json({ error: "Hanya mutasi menunggu yang dapat diedit." }, { status: 409 });
    if (!body.toUnitId || !body.toRoomId || !String(body.reason || "").trim() || !(await validateRoomInUnit(body.toRoomId, body.toUnitId))) {
      return NextResponse.json({ error: "Unit, ruangan tujuan, dan alasan wajib valid." }, { status: 400 });
    }
    if (body.mutationDate && isNaN(new Date(body.mutationDate).getTime())) return NextResponse.json({ error: "Tanggal tidak valid." }, { status: 400 });
    const data = await prisma.assetMutation.update({ where: { id: mutation.id }, data: {
      toUnitId: body.toUnitId, toRoomId: body.toRoomId, reason: body.reason,
      newResponsibleUserId: body.newResponsibleUserId || null,
      mutationDate: body.mutationDate ? new Date(body.mutationDate) : mutation.mutationDate,
      notes: body.notes || null
    }, include });
    await createAuditLog({ session, action: "UPDATE_MUTATION", module: "Mutasi Aset", description: `Mutasi ${mutation.asset.assetCode} diperbarui.`, ipAddress: requestIp(request) });
    return NextResponse.json({ data });
  }
  const expected = body.action === "complete" ? "DISETUJUI" : "MENUNGGU";
  if (mutation.approvalStatus !== expected) return NextResponse.json({ error: "Status mutasi sudah berubah." }, { status: 409 });
  const result = await prisma.$transaction(async (tx) => {
    const current = await tx.assetMutation.findUnique({ where: { id: mutation.id } });
    if (current?.approvalStatus !== expected) throw new Error("CONFLICT");
    if (body.action === "approve") {
      const asset = await tx.asset.findUnique({ where: { id: mutation.assetId } });
      if (!asset || asset.deletedAt || asset.unitId !== mutation.fromUnitId || asset.roomId !== mutation.fromRoomId) throw new Error("LOCATION_CHANGED");
      await tx.asset.update({ where: { id: mutation.assetId, deletedAt: null }, data: {
        unitId: mutation.toUnitId, roomId: mutation.toRoomId,
        responsibleUserId: mutation.newResponsibleUserId || mutation.oldResponsibleUserId,
        lifecycleStatus: "DIPINDAHKAN",
        lifecycleLogs: { create: { status: "DIPINDAHKAN", description: `Mutasi: ${mutation.reason}`, createdById: session.user.id } }
      } });
    } else if (body.action === "complete") {
      const asset = await tx.asset.findUnique({ where: { id: mutation.assetId } });
      if (!asset || asset.deletedAt || asset.unitId !== mutation.toUnitId || asset.roomId !== mutation.toRoomId || asset.lifecycleStatus !== "DIPINDAHKAN") throw new Error("LOCATION_CHANGED");
      await tx.asset.update({ where: { id: mutation.assetId, deletedAt: null }, data: { lifecycleStatus: "AKTIF" } });
    }
    const transitioned = await tx.assetMutation.updateMany({ where: { id: mutation.id, approvalStatus: expected }, data: {
      ...(body.action === "approve" ? { approvalStatus: "DISETUJUI", approvedById: session.user.id, approvedAt: new Date() } : {}),
      ...(body.action === "reject" ? { approvalStatus: "DITOLAK", approvedById: session.user.id, approvedAt: new Date() } : {}),
      ...(body.action === "cancel" ? { approvalStatus: "DIBATALKAN" } : {}),
      ...(body.action === "complete" ? { approvalStatus: "SELESAI" } : {})
    } });
    if (transitioned.count !== 1) throw new Error("CONFLICT");
    return tx.assetMutation.findUniqueOrThrow({ where: { id: mutation.id }, include });
  }).catch((error) => {
    if (error instanceof Error && ["CONFLICT", "LOCATION_CHANGED"].includes(error.message)) return null;
    throw error;
  });
  if (!result) return NextResponse.json({ error: "Status atau lokasi aset sudah berubah. Muat ulang data." }, { status: 409 });
  await createAuditLog({ session, action: `${body.action.toUpperCase()}_MUTATION`, module: "Mutasi Aset", description: `Mutasi ${mutation.asset.assetCode}: ${body.action}.`, ipAddress: requestIp(request) });
  return NextResponse.json({ data: result });
}
