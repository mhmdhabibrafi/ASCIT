"use client";

import { Download, FileText, Printer, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { EmptyPanel, PageHeader, PageStack } from "@/components/ui/page";
import { MetricCard } from "@/components/ui/metric-card";
import { ReportExportButton } from "@/components/ui/export-preview";
import { hospitalBrand, systemBrand } from "@/lib/branding";
import { formatPreventiveDate, preventiveCategoryNames, preventiveCoverageLabels } from "@/lib/preventive-coverage";
import { humanizeEnum } from "@/lib/utils";

const reportTypes = [
  ["assets", "Laporan seluruh aset"],
  ["services", "Laporan maintenance"],
  ["preventive-coverage", "Laporan Preventive Maintenance"],
  ["preventive", "Rekap preventive bulanan"],
  ["mutations", "Laporan mutasi"],
  ["ai", "Laporan AI Decision Support"]
];

function escapeHtml(value: unknown) {
  const normalized = value === null || value === undefined || String(value).trim() === "" ? "-" : value;
  return String(normalized)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function buildPrintDocument({
  reportLabel,
  summary,
  rows,
  columns: originalColumns
}: {
  reportLabel: string;
  summary: { unit: string; category: string; segment: string; condition: string };
  rows: any[];
  columns: Array<[string, string]>;
}) {
  const isAssetReport = originalColumns.some(([key]) => key === "assetCode");
  const columns = isAssetReport 
    ? originalColumns
        .filter(([key]) => ["no", "assetCode", "namaBarang", "jenisBarang", "serialNumber", "unit", "ruangan", "segment", "ipAddress", "macAddress", "catatan"].includes(key))
        .map(([key, label]) => [key, key === "catatan" ? "Keterangan" : label] as [string, string])
    : originalColumns;

  const printedAt = new Date().toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
  const documentDate = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });

  const tableHead = columns.map(([key, label]) => {
    return `<th>${escapeHtml(label)}</th>`;
  }).join("");
  const tableBody = rows.length
    ? rows
        .map((row) => `<tr>${columns.map(([key]) => {
          const isWrap = key === 'namaBarang' || key === 'catatan' || key === 'aset';
          const isCenter = key === 'no' || key === 'skorRisiko' || key === 'skor';
          const style = isCenter ? ' style="text-align:center;"' : '';
          const cls = isWrap ? ' class="wrap"' : '';
          return `<td${cls}${style}>${escapeHtml(row[key])}</td>`;
        }).join("")}</tr>`)
        .join("")
    : `<tr><td colspan="${Math.max(columns.length, 1)}" class="empty">Tidak ada data laporan.</td></tr>`;

  const summarySection = "";

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(reportLabel)} - ${escapeHtml(systemBrand.name)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; background: #fff; line-height: 1.35; }
    .header-print { display: flex; justify-content: space-between; align-items: center; width: 100%; border-bottom: 2px solid #0f766e; padding-bottom: 9px; margin-bottom: 14px; }
    .header-left { display: flex; align-items: center; gap: 12px; }
    .header-left img { display: block; width: auto; height: 38px; max-width: 190px; object-fit: contain; object-position: left center; }
    .header-right { text-align: right; }
    .header-right .brand { color: #047857; font-size: 14pt; font-weight: 900; margin: 0; letter-spacing: 0.5px; }
    .header-right .subtitle { color: #64748b; font-size: 7.5pt; font-weight: 700; margin: 1px 0 0; }
    h1 { font-size: 14pt; font-weight: 800; text-align: center; margin: 0 0 12px; color: #0f172a; text-transform: uppercase; }
    
    .info-bar { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 10px; }
    .info-left { display: flex; gap: 16px; }
    .info-item span { font-weight: bold; }
    
    table { width: 100%; border-collapse: collapse; table-layout: auto; margin-bottom: 14px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th, td { border: 1px solid #94a3b8; padding: 4px 5px; text-align: left; vertical-align: top; font-size: 7.5pt; }
    th { background: #e2e8f0; color: #0f172a; font-size: 7pt; font-weight: 800; text-transform: uppercase; text-align: center; white-space: normal; }
    td { overflow-wrap: anywhere; }
    td.wrap { white-space: normal; min-width: 90px; }
    tbody tr:nth-child(even) td { background: #f8fafc; }
    .empty { text-align: center; color: #666; font-style: italic; padding: 20px; }
    
    .footer { margin-top: 20px; display: flex; justify-content: flex-end; page-break-inside: avoid; }
    .signature { text-align: center; width: 250px; }
    .signature-date { margin-bottom: 8px; font-size: 10px; }
    .signature-title { margin-bottom: 60px; font-size: 10px; }
    .signature-name { font-weight: bold; font-size: 10px; }
    .signature-nip { margin-top: 4px; font-size: 10px; border-top: 1px solid #000; padding-top: 4px; display: inline-block; min-width: 150px; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="header-print">
    <div class="header-left">
      <div>
        <img src="/images/rs-awal-bros-logo.png" alt="${escapeHtml(hospitalBrand.name)}" onerror="this.style.display='none'" />
      </div>
    </div>
    <div class="header-right">
      <div class="brand">ASCIT</div>
      <div class="subtitle">Asset Care Information Technology System</div>
    </div>
  </div>
  
  <h1>${escapeHtml(reportLabel.toUpperCase())}</h1>

  <div class="info-bar">
    <div class="info-left">
      <div class="info-item"><span>Unit:</span> ${escapeHtml(summary.unit)}</div>
      <div class="info-item"><span>Kategori:</span> ${escapeHtml(summary.category)}</div>
      <div class="info-item"><span>Segmen:</span> ${escapeHtml(summary.segment)}</div>
      <div class="info-item"><span>Kondisi:</span> ${escapeHtml(summary.condition)}</div>
    </div>
    <div>
      <div class="info-item"><span>Total Data:</span> ${rows.length} baris</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>${tableHead || "<th>Laporan</th>"}</tr>
    </thead>
    <tbody>
      ${tableBody}
    </tbody>
  </table>

  ${summarySection}

  <div class="footer">
    <div class="signature">
      <div class="signature-date">Pekanbaru, ${escapeHtml(documentDate)}</div>
      <div class="signature-title">Mengetahui,<br/>Penanggung Jawab IT</div>
      <div class="signature-name">Arpi Nanda Putra</div>
      <div class="signature-nip">NIP/NIK: -</div>
    </div>
  </div>
</body>
</html>`;
}

export function ReportsClient() {
  const [master, setMaster] = useState<any>(null);
  const [report, setReport] = useState<any>({ rows: [], columns: [] });
  const [filters, setFilters] = useState(() => {
    const year = String(new Date().getFullYear());
    return {
      type: "assets", year, unitId: "", categoryId: "", segmentId: "", conditionStatus: "",
      startDate: `${year}-01-01`, endDate: `${year}-12-31`, coverageStatus: ""
    };
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(10);

  async function load() {
    setLoading(true);
    setVisibleCount(10);
    const query = new URLSearchParams(filters);
    try {
      const [reportRes, masterRes] = await Promise.all([fetch(`/api/reports?${query}`), fetch("/api/master-data")]);
      setReport(await reportRes.json());
      if (reportRes.ok) setAppliedFilters(filters);
      setMaster(await masterRes.json());
    } catch {
      setReport({ error: "Gagal memuat laporan. Silakan coba lagi." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setVisibleCount(10);
  }, [filters]);

  const reportLabel = `${reportTypes.find(([value]) => value === appliedFilters.type)?.[1] || "Laporan"}${appliedFilters.type === "preventive" ? ` ${appliedFilters.year}` : ""}`;
  const isCoverageDraft = filters.type === "preventive-coverage";
  const isCoverageReport = appliedFilters.type === "preventive-coverage";
  const coveragePeriod = isCoverageReport
    ? `${formatPreventiveDate(appliedFilters.startDate)} – ${formatPreventiveDate(appliedFilters.endDate)}`
    : "";
  const rows = report.rows || [];
  const columns = report.columns || [];
  const completedCount = isCoverageReport ? rows.filter((row: { status: string }) => row.status === preventiveCoverageLabels.completed).length : 0;
  const categories = isCoverageDraft
    ? master?.categories?.filter((category: { name: string }) => preventiveCategoryNames.includes(category.name.toLowerCase()))
    : master?.categories;
  const summary = useMemo(() => {
    const unit = master?.units?.find((item: any) => item.id === appliedFilters.unitId)?.name || "Semua unit";
    const category = master?.categories?.find((item: any) => item.id === appliedFilters.categoryId)?.name || "Semua kategori";
    const segment = master?.segments?.find((item: any) => item.id === appliedFilters.segmentId)?.name || "Semua segmen";
    const condition = appliedFilters.conditionStatus ? humanizeEnum(appliedFilters.conditionStatus) : "Semua kondisi";
    return { unit, category, segment, condition };
  }, [appliedFilters, master]);

  function printReport() {
    const popup = window.open("", "_blank", "width=1120,height=760");
    if (!popup) {
      window.alert("Pop-up print diblokir browser.");
      return;
    }

    popup.document.write(buildPrintDocument({ reportLabel: coveragePeriod ? `${reportLabel} (${coveragePeriod})` : reportLabel, summary, rows, columns }));
    popup.document.close();
    popup.focus();
    const triggerPrint = () => window.setTimeout(() => popup.print(), 350);
    if (popup.document.readyState === "complete") triggerPrint();
    else popup.addEventListener("load", triggerPrint, { once: true });
  }

  return (
    <PageStack>
      <PageHeader
        eyebrow="Monitoring"
        title="Laporan"
        description="Buka ringkasan aset, maintenance, mutasi, dan AI Decision Support dalam format yang mudah dibaca untuk evaluasi monitoring."
        actions={
          <>
            <ReportExportButton
              title={`${reportLabel} CSV`}
              previewUrl={`/api/reports?${new URLSearchParams(appliedFilters)}`}
              downloadUrl={`/api/reports?${new URLSearchParams({ ...appliedFilters, format: "csv" })}`}
              disabled={loading || Boolean(report.error)}
            >
              <Download className="h-4 w-4" />
              CSV
            </ReportExportButton>
            <Button type="button" variant="outline" onClick={printReport} disabled={loading || Boolean(report.error)}>
              <Printer className="h-4 w-4" />
              Print
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-4 w-4 text-emerald-700" />
            Filter Laporan
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); void load(); }}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Field label="Jenis laporan">
              <Select value={filters.type} onChange={(event) => {
                const type = event.target.value;
                setFilters((prev) => ({ ...prev, type, categoryId: type === "preventive-coverage" ? "" : prev.categoryId }));
              }}>
                {reportTypes.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            {filters.type === "preventive" ? <Field label="Tahun preventive">
              <Input type="number" min="2000" max="2100" value={filters.year} onChange={(event) => setFilters((prev) => ({ ...prev, year: event.target.value }))} />
            </Field> : null}
            {isCoverageDraft && <>
              <Field label="Tanggal Mulai">
                <Input type="date" required max={filters.endDate || undefined} value={filters.startDate} onChange={(event) => setFilters((prev) => ({ ...prev, startDate: event.target.value }))} />
              </Field>
              <Field label="Tanggal Akhir">
                <Input type="date" required min={filters.startDate || undefined} value={filters.endDate} onChange={(event) => setFilters((prev) => ({ ...prev, endDate: event.target.value }))} />
              </Field>
              <Field label="Status Preventive">
                <Select value={filters.coverageStatus} onChange={(event) => setFilters((prev) => ({ ...prev, coverageStatus: event.target.value }))}>
                  <option value="">Semua status</option>
                  <option value="completed">{preventiveCoverageLabels.completed}</option>
                  <option value="pending">{preventiveCoverageLabels.pending}</option>
                </Select>
              </Field>
            </>}
            <Field label="Unit">
              <Select value={filters.unitId} onChange={(event) => setFilters((prev) => ({ ...prev, unitId: event.target.value }))}>
                <option value="">Semua unit</option>
                {master?.units?.map((unit: any) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Kategori">
              <Select value={filters.categoryId} onChange={(event) => setFilters((prev) => ({ ...prev, categoryId: event.target.value }))}>
                <option value="">Semua kategori</option>
                {categories?.map((category: { id: string; name: string }) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Segmen">
              <Select value={filters.segmentId} onChange={(event) => setFilters((prev) => ({ ...prev, segmentId: event.target.value }))}>
                <option value="">Semua segmen</option>
                {master?.segments?.map((segment: any) => (
                  <option key={segment.id} value={segment.id}>
                    {segment.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Kondisi">
              <Select value={filters.conditionStatus} onChange={(event) => setFilters((prev) => ({ ...prev, conditionStatus: event.target.value }))}>
                <option value="">Semua kondisi</option>
                {master?.conditions?.map((condition: string) => (
                  <option key={condition} value={condition}>
                    {humanizeEnum(condition)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-end">
            <Button type="submit" className="w-full sm:w-auto sm:min-w-[180px]" disabled={loading}>
              <Search className="h-4 w-4" />
              Tampilkan
            </Button>
          </div>
          </form>
        </CardContent>
      </Card>

      <section className="grid gap-4 sm:grid-cols-3">
        {isCoverageReport ? <>
          <MetricCard icon={FileText} label="Total Aset" value={rows.length} layout="horizontal" />
          <MetricCard icon={FileText} label={preventiveCoverageLabels.completed} value={completedCount} tone="success" layout="horizontal" />
          <MetricCard icon={FileText} label={preventiveCoverageLabels.pending} value={rows.length - completedCount} tone="warning" layout="horizontal" />
        </> : <>
        <MetricCard icon={FileText} label="Jenis Laporan" value={reportLabel} compact layout="horizontal" />
        <MetricCard icon={FileText} label="Filter Unit" value={summary.unit} compact layout="horizontal" />
        <MetricCard icon={FileText} label="Total Baris" value={rows.length} layout="horizontal" />
        {appliedFilters.type === "preventive" ? <MetricCard icon={FileText} label="Selesai" value={rows.reduce((sum: number, row: any) => sum + Number(row.selesai || 0), 0)} layout="horizontal" /> : null}
        </>}
      </section>

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>{reportLabel}</CardTitle>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{summary.unit} / {summary.category} / {summary.condition}</p>
            {coveragePeriod && <p className="text-sm text-muted-foreground">Periode {coveragePeriod}</p>}
          </div>
          <Badge tone="info">{columns.length} kolom</Badge>
        </CardHeader>
        <CardContent className="grid gap-3">
          {loading ? <EmptyPanel title="Memuat laporan" description="Data laporan sedang dihitung dari database." /> : null}
          {!loading && report.error ? <EmptyPanel title="Laporan tidak dapat dimuat" description={report.error} /> : null}
          {!loading && !report.error && !rows.length ? <EmptyPanel title="Tidak ada data laporan" description="Ubah filter atau tambah data operasional terlebih dahulu." /> : null}
          {!loading && rows.length > 0 && (
            <>
              <div className="grid gap-3">
                {rows.slice(0, visibleCount).map((row: any, index: number) => (
                  <ReportRow key={index} row={row} columns={columns} />
                ))}
              </div>
              {visibleCount < rows.length ? (
                <div className="mt-4 flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full sm:w-auto font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    onClick={() => setVisibleCount((prev) => prev + 10)}
                  >
                    Tampilkan Lebih Banyak ({rows.length - visibleCount} item tersisa)
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </PageStack>
  );
}

function ReportRow({ row, columns }: { row: any; columns: Array<[string, string]> }) {
  const titleColumn = columns.find(([key]) => key === "namaBarang" || key === "aset") || columns[1] || columns[0];
  const codeColumn = columns.find(([key]) => key === "assetCode" || key === "barcode" || key === "kode");
  const detailColumns = columns.filter((column) => column[0] !== "no" && column[0] !== titleColumn?.[0] && column[0] !== codeColumn?.[0]);

  return (
    <article className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-panel transition hover:border-emerald-200">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="text-base font-bold leading-snug text-slate-950">{String((titleColumn ? row[titleColumn[0]] : null) ?? (codeColumn ? row[codeColumn[0]] : null) ?? "-")}</div>
          {codeColumn ? <div className="mt-1.5 text-xs font-bold text-emerald-700">{String(row[codeColumn[0]] ?? "-")}</div> : null}
        </div>
        <Badge tone="muted">Laporan</Badge>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {detailColumns.map(([key, label]) => (
          <div key={key} className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-400">{label}</div>
            <div className="mt-2.5 break-words text-sm leading-6 text-slate-800">{String(row[key] ?? "-")}</div>
          </div>
        ))}
      </div>
    </article>
  );
}
