import { NextRequest, NextResponse } from "next/server";
import { PATCH } from "@/app/api/mutations/route";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/api", () => ({
  requireSession: jest.fn().mockResolvedValue({ session: { user: { id: "admin" } }, response: null }),
  hasSessionPermission: jest.fn().mockReturnValue(true),
  forbidden: () => NextResponse.json({ error: "Forbidden" }, { status: 403 }),
  requestIp: () => null,
  validateRoomInUnit: jest.fn()
}));
jest.mock("@/lib/audit", () => ({ createAuditLog: jest.fn() }));
jest.mock("@/lib/prisma", () => ({ prisma: {
  assetMutation: { findUnique: jest.fn() },
  $transaction: jest.fn()
} }));

const mutation = {
  id: "m1", assetId: "a1", createdById: "admin", approvalStatus: "DISETUJUI",
  fromUnitId: "u1", fromRoomId: "r1", toUnitId: "u2", toRoomId: "r2",
  asset: { assetCode: "IT-001" }
};
const request = () => new NextRequest("http://localhost:3000/api/mutations", {
  method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "m1", action: "complete" })
});

test("completion stores SELESAI and refuses a second completion", async () => {
  const tx = {
    assetMutation: {
      findUnique: jest.fn().mockResolvedValue(mutation),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: jest.fn().mockResolvedValue({ ...mutation, approvalStatus: "SELESAI" })
    },
    asset: {
      findUnique: jest.fn().mockResolvedValue({ unitId: "u2", roomId: "r2", lifecycleStatus: "DIPINDAHKAN" }),
      update: jest.fn().mockResolvedValue({})
    }
  };
  (prisma.assetMutation.findUnique as jest.Mock)
    .mockResolvedValueOnce(mutation)
    .mockResolvedValueOnce({ ...mutation, approvalStatus: "SELESAI" });
  (prisma.$transaction as jest.Mock).mockImplementation((callback) => callback(tx));

  expect((await PATCH(request())).status).toBe(200);
  expect(tx.assetMutation.updateMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: "m1", approvalStatus: "DISETUJUI" },
    data: { approvalStatus: "SELESAI" }
  }));
  expect((await PATCH(request())).status).toBe(409);
  expect(prisma.$transaction).toHaveBeenCalledTimes(1);
});
