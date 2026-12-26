import { NextRequest, NextResponse } from "next/server";
import { GET } from "@/app/api/recommendations/route";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/api", () => ({
  requireSession: jest.fn().mockResolvedValue({ session: { user: { id: "admin" } }, response: null }),
  hasSessionPermission: jest.fn().mockReturnValue(true),
  forbidden: () => NextResponse.json({ error: "Forbidden" }, { status: 403 })
}));
jest.mock("@/lib/prisma", () => ({ prisma: { assetReplacementRecommendation: {
  count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([])
} } }));

test("recommendation search uses the assetName field", async () => {
  const response = await GET(new NextRequest("http://localhost:3000/api/recommendations?search=Lenovo"));
  expect(response.status).toBe(200);
  expect(prisma.assetReplacementRecommendation.count).toHaveBeenCalledWith({ where: {
    asset: { assetType: "IT", deletedAt: null, OR: [
      { assetName: { contains: "Lenovo", mode: "insensitive" } },
      { assetCode: { contains: "Lenovo", mode: "insensitive" } }
    ] }
  } });
});
