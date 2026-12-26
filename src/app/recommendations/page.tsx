import { ReplacementRecommendationsClient } from "@/components/dashboard/replacement-recommendations-client";

export default async function RecommendationsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return <ReplacementRecommendationsClient initialTab={tab === "analisis" ? "analisis" : "daftar"} />;
}
