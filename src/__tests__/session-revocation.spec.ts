import { getServerSession } from "next-auth";
import { requireSession } from "@/lib/api";
import { prisma } from "@/lib/prisma";

jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth", () => ({ authOptions: {} }));
jest.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: jest.fn() } } }));

test("a user update revokes JWT sessions issued before that update", async () => {
  (getServerSession as jest.Mock).mockResolvedValue({ user: { id: "u1", loginAt: 1000 } });
  (prisma.user.findUnique as jest.Mock).mockResolvedValue({
    id: "u1", isActive: true, updatedAt: new Date(1001),
    role: { name: "STAF_IT", permissions: ["asset:read"] }
  });
  expect((await requireSession()).response?.status).toBe(401);
  (prisma.user.findUnique as jest.Mock).mockResolvedValueOnce({
    id: "u1", isActive: true, updatedAt: new Date(999),
    role: { name: "STAF_IT", permissions: ["asset:read"] }
  });
  expect((await requireSession()).response).toBeNull();
});
