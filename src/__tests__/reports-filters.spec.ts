import { NextRequest, NextResponse } from "next/server";
import { GET } from "@/app/api/reports/route";
import { requireSession, hasSessionPermission } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { preventiveQuestionPeriod } from "@/lib/preventive-coverage";

jest.mock("@/lib/api", () => ({
  requireSession: jest.fn(), hasSessionPermission: jest.fn(),
  forbidden: () => NextResponse.json({ error: "Forbidden" }, { status: 403 }),
  requestIp: () => null
}));
jest.mock("@/lib/prisma", () => ({ prisma: {
  segment: { findUnique: jest.fn() },
  asset: { findMany: jest.fn(), count: jest.fn() },
  serviceRecord: { findMany: jest.fn(), count: jest.fn() },
  assetMutation: { findMany: jest.fn(), count: jest.fn() },
  aiAssetRecommendation: { findMany: jest.fn(), count: jest.fn() }
} }));
jest.mock("@/lib/audit", () => ({ createAuditLog: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  (requireSession as jest.Mock).mockResolvedValue({ session: { user: { id: "admin" } }, response: null });
  (hasSessionPermission as jest.Mock).mockReturnValue(true);
  (prisma.asset.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.asset.count as jest.Mock).mockResolvedValue(25);
  (prisma.serviceRecord.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.serviceRecord.count as jest.Mock).mockResolvedValue(27);
});

test("asset preview excludes deleted rows and applies all visible filters", async () => {
  const response = await GET(new NextRequest("http://localhost:3000/api/reports?type=assets&unitId=u1&roomId=r1&search=Lenovo&preview=1"));
  expect(response.status).toBe(200);
  expect((await response.json()).totalRows).toBe(25);
  expect(prisma.asset.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: expect.objectContaining({ deletedAt: null, unitId: "u1", roomId: "r1", OR: expect.any(Array) }),
    take: 10
  }));
});

test("maintenance report filters its related assets by unit", async () => {
  const response = await GET(new NextRequest("http://localhost:3000/api/reports?type=services&unitId=missing"));
  expect(response.status).toBe(200);
  expect(prisma.serviceRecord.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { asset: expect.objectContaining({ unitId: "missing", deletedAt: null }) }
  }));
});

test("preventive recap counts scheduled and completed work in their respective months per asset", async () => {
  (prisma.serviceRecord.count as jest.Mock).mockResolvedValue(2);
  (prisma.serviceRecord.findMany as jest.Mock).mockResolvedValue([
    {
      assetId: "a1", status: "SELESAI",
      scheduledDate: new Date("2027-01-15T00:00:00.000Z"), completedDate: new Date("2027-02-03T00:00:00.000Z"),
      asset: { assetCode: "IT-001", assetName: "PC", unit: { name: "IT" } }
    },
    {
      assetId: "a1", status: "TERJADWAL",
      scheduledDate: new Date("2027-02-10T00:00:00.000Z"), completedDate: null,
      asset: { assetCode: "IT-001", assetName: "PC", unit: { name: "IT" } }
    }
  ]);

  const response = await GET(new NextRequest("http://localhost:3000/api/reports?type=preventive&year=2027&unitId=u1"));
  const report = await response.json();

  expect(response.status).toBe(200);
  expect(prisma.serviceRecord.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: expect.objectContaining({ type: "PREVENTIVE", asset: expect.objectContaining({ unitId: "u1" }) })
  }));
  expect(report.rows).toEqual([
    expect.objectContaining({ bulan: "Januari 2027", kode: "IT-001", dijadwalkan: 1, selesai: 0 }),
    expect.objectContaining({ bulan: "Februari 2027", kode: "IT-001", dijadwalkan: 1, selesai: 1 })
  ]);
});

test("preventive coverage includes assets without a completion and uses the full last day in WIB", async () => {
  (prisma.asset.count as jest.Mock).mockResolvedValue(2);
  (prisma.asset.findMany as jest.Mock).mockResolvedValue([
    { assetCode: "IT-001", assetName: "PC", serviceRecords: [{ completedDate: new Date("2026-12-26T16:59:59Z") }] },
    { assetCode: "IT-002", assetName: "Printer", serviceRecords: [] }
  ]);

  const response = await GET(new NextRequest("http://localhost/api/reports?type=preventive-coverage&startDate=2026-12-26&endDate=2026-12-26&roomId=r1&preview=1"));
  expect(response.status).toBe(200);
  expect(prisma.asset.findMany).toHaveBeenCalledWith(expect.objectContaining({
    take: 10,
    where: expect.objectContaining({
      assetType: "IT", deletedAt: null, roomId: "r1",
      category: { name: { in: ["komputer pc", "komputer", "printer", "laptop"], mode: "insensitive" } }
    }),
    select: expect.objectContaining({
      serviceRecords: expect.objectContaining({
        where: { type: "PREVENTIVE", status: "SELESAI", completedDate: {
          gte: new Date("2026-12-25T17:00:00Z"), lt: new Date("2026-12-26T17:00:00Z")
        } },
        orderBy: { completedDate: "desc" },
        take: 1
      })
    })
  }));
  expect(await response.json()).toMatchObject({
    totalRows: 2,
    rows: [
      { kode: "IT-001", status: "Sudah preventive", selesai: "26 Des 2026" },
      { kode: "IT-002", status: "Belum preventive", selesai: "—" }
    ]
  });
});

test.each([["completed", "some"], ["pending", "none"]])("preventive coverage applies %s before limiting the preview", async (status, relation) => {
  const response = await GET(new NextRequest(`http://localhost/api/reports?type=preventive-coverage&startDate=2026-01-01&endDate=2026-12-31&coverageStatus=${status}&preview=1`));
  expect(response.status).toBe(200);
  expect(prisma.asset.count).toHaveBeenCalledWith({
    where: expect.objectContaining({ serviceRecords: { [relation]: expect.objectContaining({ type: "PREVENTIVE", status: "SELESAI" }) } })
  });
});

test.each(["startDate=2026-02-30&endDate=2026-03-01", "startDate=2026-02-02&endDate=2026-02-01", "endDate=2026-12-31"])(
  "preventive coverage rejects invalid date ranges (%s)",
  async (range) => {
    const response = await GET(new NextRequest(`http://localhost/api/reports?type=preventive-coverage&${range}`));
    expect(response.status).toBe(400);
    expect(prisma.asset.findMany).not.toHaveBeenCalled();
  }
);

test.each([
  "Berapa aset sudah preventive tahun 2026?",
  "Berapa yang belum preventive dari 1 Jan sampai 31 Des 2026?",
  "Jumlah preventive dari 2026-01-01 sampai 2026-12-31"
])("assistant uses report boundaries for %s", (question) => {
  expect(preventiveQuestionPeriod(question)?.completed.completedDate).toEqual({
    gte: new Date("2025-12-31T17:00:00Z"), lt: new Date("2026-12-31T17:00:00Z")
  });
});

test("assistant asks for boundaries without silently treating a month as the whole year", () => {
  expect(preventiveQuestionPeriod("Berapa yang sudah preventive bulan Mei tahun 2026?")).toBeNull();
});
