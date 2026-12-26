"use client";

import { Activity, AlertCircle, Bot, Database, Layers3, RefreshCw, Timer, Zap } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MetricCard } from "@/components/ui/metric-card";
import { EmptyPanel, PageHeader, PageStack } from "@/components/ui/page";
import type { HealthCheckResponse } from "@/lib/health-check";
import { formatDateTime, humanizeEnum } from "@/lib/utils";

type AiMetrics = {
  healthStatus: "HEALTHY" | "DEGRADED" | "UNHEALTHY";
  model: string;
  latestRunStatus?: string | null;
  queue: { pending: number; processing: number; completed: number; failed: number; completedLast24Hours: number; failedLast24Hours: number };
  inference: { avgDurationMs: number };
  cache: { totalEntries: number; latestRunHitCount: number; latestRunMissCount: number };
  runtime: { reachable: boolean; responseTimeMs: number; loadedModels: Array<{ name: string }> };
};

const healthChecks = [
  { key: "database", label: "Database", icon: Database },
  { key: "api", label: "API ASCIT", icon: Activity },
  { key: "cache", label: "Cache aplikasi", icon: Zap }
] as const;

export function MonitoringDashboard() {
  const [health, setHealth] = useState<HealthCheckResponse | null>(null);
  const [ai, setAi] = useState<AiMetrics | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const options = { cache: "no-store" as const, signal: AbortSignal.timeout(9000) };
    const [healthResult, systemResult] = await Promise.allSettled([
      fetch("/api/health", options).then((response) => response.json()),
      fetch("/api/system/health", options).then(async (response) => response.ok ? response.json() : null)
    ]);
    setHealth(healthResult.status === "fulfilled" ? healthResult.value : null);
    setAi(systemResult.status === "fulfilled" ? systemResult.value?.aiMetrics || null : null);
    setLastUpdate(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    const interval = setInterval(refresh, 30_000);
    return () => clearInterval(interval);
  }, [refresh]);

  const connectionTone = !ai?.runtime.reachable ? "danger" : "success";
  const recentTone = ai?.queue.failedLast24Hours ? "warning" : "info";

  return (
    <PageStack>
      <PageHeader
        eyebrow="Monitoring"
        title="Status Sistem"
        description="Koneksi Ollama, aktivitas antrean AI, dan kesehatan layanan ASCIT."
        actions={
          <Button type="button" variant="outline" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Perbarui
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex-col items-start gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2"><Bot className="h-4 w-4 text-emerald-700" /> Ollama & Antrean AI</CardTitle>
            <p className="mt-1 text-sm text-slate-600">
              {ai ? `${ai.model} · Analisis terakhir ${humanizeEnum(ai.latestRunStatus)}` : "Status mesin AI"}
            </p>
          </div>
          {ai && <Badge tone={connectionTone}>{ai.runtime.reachable ? "Ollama terhubung" : "Ollama tidak terhubung"}</Badge>}
        </CardHeader>
        <CardContent className="grid gap-4">
          {ai ? <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard icon={Bot} label="Respons Ollama" value={ai.runtime.reachable ? `${ai.runtime.responseTimeMs} ms` : "Tidak tersedia"} tone={connectionTone} compact hint={ai.runtime.loadedModels[0]?.name ? `Model dimuat: ${ai.runtime.loadedModels.map((model) => model.name).join(", ")}` : "Belum ada model yang dimuat"} layout="horizontal" />
              <MetricCard icon={Layers3} label="Antrean aktif" value={ai.queue.pending + ai.queue.processing} hint={`${ai.queue.processing} diproses · ${ai.queue.pending} menunggu`} layout="horizontal" />
              <MetricCard icon={AlertCircle} label="Gagal dalam 24 jam" value={ai.queue.failedLast24Hours} tone={recentTone} hint={`${ai.queue.completedLast24Hours} selesai dalam 24 jam`} layout="horizontal" />
              <MetricCard icon={Timer} label="Rata-rata inferensi" value={ai.inference.avgDurationMs ? `${(ai.inference.avgDurationMs / 1000).toFixed(1)} dtk` : "Belum terukur"} compact hint="Dari maksimal 100 pekerjaan selesai terakhir" layout="horizontal" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-sm">
              <div className="grid gap-1 text-slate-600">
                <p>Riwayat seluruh waktu · {ai.queue.completed} selesai · {ai.queue.failed} gagal</p>
                <p>Cache · {ai.cache.totalEntries} entri · {ai.cache.latestRunHitCount} hit dan {ai.cache.latestRunMissCount} miss pada analisis terakhir</p>
              </div>
              <Link className="font-semibold text-emerald-700 hover:underline" href="/recommendations?tab=analisis">Buka Dashboard Analisis AI</Link>
            </div>
          </> : <EmptyPanel title={loading ? "Memuat status Ollama" : "Status Ollama belum tersedia"} />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-col items-start gap-2 sm:flex-row sm:items-center">
          <div>
            <CardTitle>Layanan ASCIT</CardTitle>
            {lastUpdate && <p className="mt-1 text-sm text-slate-600">Pemeriksaan terakhir {formatDateTime(lastUpdate)} · diperbarui setiap 30 detik</p>}
          </div>
          {health && <Badge tone={health.status === "healthy" ? "success" : health.status === "degraded" ? "warning" : "danger"}>
            {health.status === "healthy" ? "Sehat" : health.status === "degraded" ? "Perlu perhatian" : "Terganggu"}
          </Badge>}
        </CardHeader>
        <CardContent>
          {health?.checks ? (
            <div className="grid gap-3 md:grid-cols-3">
              {healthChecks.map(({ key, label, icon }) => {
                const check = health.checks[key];
                const good = check.status === "ok";
                return <MetricCard key={key} icon={icon} label={label} tone={good ? "success" : "warning"} value={good ? "Berfungsi" : humanizeEnum(check.status)} hint={`${check.message} · ${check.responseTime.toFixed(1)} ms`} compact layout="horizontal" />;
              })}
            </div>
          ) : <EmptyPanel title={loading ? "Memuat status layanan" : "Status layanan belum tersedia"} />}
          {health?.metrics?.cacheStats && <p className="mt-3 text-sm text-slate-600">Cache aplikasi · {health.metrics.cacheStats.size} entri · {health.metrics.cacheStats.hits} hit · {health.metrics.cacheStats.misses} miss · rasio hit {health.metrics.cacheStats.hitRate}</p>}
        </CardContent>
      </Card>
    </PageStack>
  );
}
