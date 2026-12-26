"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

export type ExportRow = Record<string, unknown>;
export type ExportColumn = [string, string];

export function ExportPreviewModal({ title, rows, columns, totalRows, maxRows, onClose, onDownload, downloading = false }: {
  title: string;
  rows: ExportRow[];
  columns: ExportColumn[];
  totalRows?: number;
  maxRows?: number;
  onClose: () => void;
  onDownload: () => void;
  downloading?: boolean;
}) {
  return (
    <Modal title={`Pratinjau ${title}`} onClose={onClose} maxWidth="max-w-6xl">
      <div className="grid gap-4">
        <p className="text-sm text-slate-600">{totalRows ?? rows.length} baris · {columns.length} kolom. Menampilkan hingga 10 baris pertama sebelum diunduh.</p>
        {maxRows && (totalRows ?? rows.length) > maxRows && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">Terlalu banyak data untuk satu file. Persempit filter hingga maksimal {maxRows} baris.</p>}
        <div className="max-h-[50vh] overflow-auto rounded-md border border-slate-200">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-700">
              <tr>{columns.map(([key, label]) => <th key={key} className="whitespace-nowrap border-b px-3 py-2 font-bold">{label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.slice(0, 10).map((row, index) => (
                <tr key={index} className="border-b last:border-0 even:bg-slate-50">
                  {columns.map(([key]) => <td key={key} className="max-w-64 break-words px-3 py-2 text-slate-700">{String(row[key] ?? "-")}</td>)}
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={Math.max(columns.length, 1)} className="px-3 py-8 text-center text-slate-500">Tidak ada data untuk diekspor.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
          <Button type="button" onClick={onDownload} disabled={downloading || Boolean(maxRows && (totalRows ?? rows.length) > maxRows)}><Download className="h-4 w-4" />{downloading ? "Menyiapkan file..." : `Unduh ${title}`}</Button>
        </div>
      </div>
    </Modal>
  );
}

export function ReportExportButton({ title, previewUrl, downloadUrl, disabled, children }: {
  title: string;
  previewUrl: string;
  downloadUrl: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const toast = useToast();
  const [preview, setPreview] = useState<{ rows: ExportRow[]; columns: ExportColumn[]; totalRows: number; maxRows?: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  async function openPreview() {
    setLoading(true);
    try {
      const separator = previewUrl.includes("?") ? "&" : "?";
      const response = await fetch(`${previewUrl}${separator}preview=1`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gagal memuat pratinjau ekspor.");
      setPreview({ rows: data.rows || [], columns: data.columns || [], totalRows: data.totalRows ?? data.rows?.length ?? 0, maxRows: data.maxRows });
    } catch (error) {
      toast.push(error instanceof Error ? error.message : "Gagal memuat pratinjau ekspor.", "error");
    } finally {
      setLoading(false);
    }
  }

  async function download() {
    setDownloading(true);
    try {
      const response = await fetch(downloadUrl, { cache: "no-store" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Gagal mengunduh file ekspor.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = response.headers.get("Content-Disposition")?.match(/filename="?([^";]+)"?/)?.[1] || "ascit-export";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPreview(null);
    } catch (error) {
      toast.push(error instanceof Error ? error.message : "Gagal mengunduh file ekspor.", "error");
    } finally {
      setDownloading(false);
    }
  }

  return <>
    <Button type="button" variant="outline" onClick={() => void openPreview()} disabled={disabled || loading}>
      {loading ? "Menyiapkan pratinjau..." : children}
    </Button>
    {preview && <ExportPreviewModal title={title} rows={preview.rows} columns={preview.columns} totalRows={preview.totalRows} maxRows={preview.maxRows} onClose={() => setPreview(null)} onDownload={() => void download()} downloading={downloading} />}
  </>;
}
