import { NextRequest, NextResponse } from "next/server";
import { POST, PATCH } from "@/app/api/service-records/route";
import { requireSession, hasSessionPermission } from "@/lib/api";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/api", () => ({
  requireSession: jest.fn(), hasSessionPermission: jest.fn(),
  forbidden: () => NextResponse.json({ error: "Forbidden" }, { status: 403 }),
  requestIp: () => null
}));
jest.mock("@/lib/prisma", () => ({ prisma: {
  asset: { findFirst: jest.fn() },
  serviceRecord: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() }
} }));
jest.mock("@/lib/audit", () => ({ createAuditLog: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  (requireSession as jest.Mock).mockResolvedValue({ session: { user: { id: "admin" } }, response: null });
  (hasSessionPermission as jest.Mock).mockReturnValue(true);
  (prisma.asset.findFirst as jest.Mock).mockResolvedValue({ id: "a1" });
  (prisma.serviceRecord.create as jest.Mock).mockResolvedValue({ id: "r1", asset: { assetCode: "IT-001" } });
  (prisma.serviceRecord.update as jest.Mock).mockResolvedValue({ id: "r1", asset: { assetCode: "IT-001" } });
  (prisma.serviceRecord.findUnique as jest.Mock).mockResolvedValue({ id: "r1", type: "PREVENTIVE", status: "TERJADWAL", scheduledDate: new Date("2027-01-10"), completedDate: null });
});

function request(method: "POST" | "PATCH", body: Record<string, unknown>) {
  return new NextRequest("http://localhost:3000/api/service-records", { method, body: JSON.stringify(body) });
}

test("preventive work requires a scheduled date", async () => {
  const response = await POST(request("POST", { assetId: "a1", type: "PREVENTIVE" }));
  expect(response.status).toBe(400);
  expect(prisma.serviceRecord.create).not.toHaveBeenCalled();
});

test("preventive schedule rejects an impossible calendar date", async () => {
  const response = await POST(request("POST", { assetId: "a1", type: "PREVENTIVE", scheduledDate: "2027-02-30" }));
  expect(response.status).toBe(400);
  expect(prisma.serviceRecord.create).not.toHaveBeenCalled();
});

test("completing preventive work requires its completion date", async () => {
  const response = await PATCH(request("PATCH", { id: "r1", status: "SELESAI" }));
  expect(response.status).toBe(400);
  expect(prisma.serviceRecord.update).not.toHaveBeenCalled();
});

test("a future preventive schedule is saved for an active IT asset", async () => {
  const response = await POST(request("POST", { assetId: "a1", type: "PREVENTIVE", scheduledDate: "2027-01-10", notes: "Pemeriksaan rutin" }));
  expect(response.status).toBe(201);
  expect(prisma.asset.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "a1", assetType: "IT", deletedAt: null } }));
  expect(prisma.serviceRecord.create).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ type: "PREVENTIVE", status: "TERJADWAL", scheduledDate: new Date("2027-01-10"), completedDate: null })
  }));
});

test("legacy preventive records allow notes to change while preserving dates", async () => {
  const completedDate = new Date("2027-01-12");
  (prisma.serviceRecord.findUnique as jest.Mock).mockResolvedValue({
    id: "r1", type: "PREVENTIVE", status: "SEDANG_DIKERJAKAN", scheduledDate: new Date("2027-01-10"), completedDate
  });
  const response = await PATCH(request("PATCH", { id: "r1", notes: "Catatan lama diperjelas." }));
  expect(response.status).toBe(200);
  expect(prisma.serviceRecord.update).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: "r1" }, data: { notes: "Catatan lama diperjelas." }
  }));

  const correction = await PATCH(request("PATCH", { id: "r1", completedDate: null }));
  expect(correction.status).toBe(200);
  expect(prisma.serviceRecord.update).toHaveBeenLastCalledWith(expect.objectContaining({ data: { completedDate: null } }));
});
