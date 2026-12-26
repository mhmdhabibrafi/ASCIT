"use client";

import { Activity, Clock3, Plus, Wrench, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { MetricCard } from "@/components/ui/metric-card";
import { Modal } from "@/components/ui/modal";
import { EmptyPanel, PageHeader, PageStack } from "@/components/ui/page";
import { SearchBar, SearchFilter } from "@/components/ui/search-bar";
import { MetricSkeleton, TableSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { formatDate, humanizeEnum } from "@/lib/utils";

const emptyForm = {
  assetId: "",
  type: "PREVENTIVE",
  status: "TERJADWAL",
  scheduledDate: todayLocal(),
  completedDate: "",
  technicianName: "",
  symptoms: "",
  actionTaken: "",
  replacedComponents: "",
  cost: "0",
  notes: ""
};

function todayLocal() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function ServiceRecordsClient() {
  const toast = useToast();
  const { data: session } = useSession();
  const canCreate = session?.user?.permissions?.includes("maintenance:create");
  const canUpdate = session?.user?.permissions?.includes("maintenance:update");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [assetSearch, setAssetSearch] = useState("");
  const [assetRoomId, setAssetRoomId] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [assetLoadError, setAssetLoadError] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [unitFilter, setUnitFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [visibleCount, setVisibleCount] = useState(10);
  const editingRecord = rows.find((row) => row.id === editingId);
  const sameStatus = editingRecord?.status === form.status;
  const sameSchedule = (editingRecord?.scheduledDate?.slice(0, 10) || "") === form.scheduledDate;
  const sameCompletion = (editingRecord?.completedDate?.slice(0, 10) || "") === form.completedDate;
  const validateDates = !editingRecord || !sameStatus || !sameSchedule || !sameCompletion;
  const legacyDateIssue = editingRecord && (
    (editingRecord.status === "SELESAI") !== Boolean(editingRecord.completedDate) ||
    (editingRecord.type === "PREVENTIVE" && !editingRecord.scheduledDate) ||
    (editingRecord.completedDate && editingRecord.scheduledDate && editingRecord.completedDate < editingRecord.scheduledDate)
  );
  const selectedAsset = assets.find((asset) => asset.id === form.assetId)
    || rows.find((row) => row.id === editingId)?.asset;
  const matchingAssets = assets.filter((asset) =>
    (!assetRoomId || asset.roomId === assetRoomId) &&
    `${asset.assetCode} ${asset.assetName}`.toLowerCase().includes(assetSearch.trim().toLowerCase())
  );
  const assetRooms = locationOptions(assets, "room");
  const recordAssets = rows.map((row) => row.asset);
  const recordUnits = locationOptions(recordAssets, "unit");
  const recordRooms = locationOptions(
    recordAssets.filter((asset) => !unitFilter || asset?.unitId === unitFilter), "room"
  );

  function openForm(row?: any) {
    setEditingId(row?.id || null);
    setAssetSearch("");
    setAssetRoomId("");
    setForm(row ? {
      assetId: row.assetId,
      type: row.type,
      status: row.status,
      scheduledDate: row.scheduledDate?.slice(0, 10) || "",
      completedDate: row.completedDate?.slice(0, 10) || "",
      technicianName: row.technicianName || "",
      symptoms: row.symptoms || "",
      actionTaken: row.actionTaken || "",
      replacedComponents: row.replacedComponents || "",
      cost: String(row.cost ?? 0),
      notes: row.notes || ""
    } : { ...emptyForm, scheduledDate: todayLocal() });
    setShowForm(true);
  }

  async function load() {
    setLoading(true);
    setLoadError(null);
    setVisibleCount(10);
    try {
      const [serviceRes, assetRes] = await Promise.all([fetch("/api/service-records"), fetch("/api/assets?assetType=IT").catch(() => null)]);
      if (!serviceRes.ok) throw new Error("Riwayat service belum dapat dimuat. Coba lagi.");
      const json = await serviceRes.json();
      setRows(json.data || []);
      setAssetLoadError(!assetRes?.ok);
      if (assetRes?.ok) {
        const json = await assetRes.json();
        setAssets(json.data || []);
      } else {
        setAssets([]);
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // load is intentionally stable for initial data fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/service-records", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          ...(editingId ? {
            id: editingId,
            status: sameStatus ? undefined : form.status,
            scheduledDate: sameSchedule ? undefined : form.scheduledDate,
            completedDate: sameCompletion ? undefined : form.completedDate
          } : {}),
          cost: parseFloat(form.cost) || 0
        })
      });
      const json = await response.json();
      if (!response.ok) {
        toast.push(json.error || "Gagal menyimpan service record.", "error");
        return;
      }
      toast.push(editingId ? "Service record berhasil diperbarui." : "Service record berhasil disimpan.", "success");
      setShowForm(false);
      setForm(emptyForm);
      await load();
    } catch {
      toast.push("Gagal menyimpan service record. Silakan coba lagi.", "error");
    } finally {
      setSaving(false);
    }
  }

  const stats = useMemo(() => {
    const preventive = rows.filter((row) => row.type === "PREVENTIVE").length;
    const corrective = rows.filter((row) => row.type === "CORRECTIVE").length;
    const scheduled = rows.filter((row) => row.status === "TERJADWAL").length;
    return { total: rows.length, preventive, corrective, scheduled };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (typeFilter !== "ALL" && row.type !== typeFilter) return false;
        if (statusFilter !== "ALL" && row.status !== statusFilter) return false;
        if (unitFilter && row.asset?.unitId !== unitFilter) return false;
        if (roomFilter && row.asset?.roomId !== roomFilter) return false;
        return true;
      })
      .filter((row) => {
        if (!keyword) return true;
        const text = [
          row.asset?.assetCode,
          row.asset?.assetName,
          row.asset?.unit?.name,
          row.asset?.room?.name,
          row.technicianName,
          row.symptoms,
          row.actionTaken,
          row.notes
        ].join(" ").toLowerCase();
        return text.includes(keyword);
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [rows, search, typeFilter, statusFilter, unitFilter, roomFilter]);

  return (
    <PageStack>
      <PageHeader
        eyebrow="Operasional"
        title="Service Records"
        description="Kelola jadwal pemeliharaan berkala (Preventive) dan riwayat perbaikan kerusakan (Corrective) aset IT dalam satu tempat."
        actions={
          canCreate ? <Button type="button" onClick={() => openForm()} disabled={loading}>
            <Plus className="h-4 w-4" />
            Tambah Record
          </Button> : null
        }
      />

      {loading ? (
        <MetricSkeleton />
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard icon={Activity} label="Total Record" value={stats.total} hint="Seluruh riwayat" />
          <MetricCard icon={Clock3} label="Preventive" value={stats.preventive} tone="info" hint="Pemeliharaan rutin" />
          <MetricCard icon={ShieldAlert} label="Corrective" value={stats.corrective} tone="danger" hint="Perbaikan kerusakan" />
          <MetricCard icon={Wrench} label="Terjadwal" value={stats.scheduled} tone="warning" hint="Belum dikerjakan" />
        </section>
      )}

      {showForm ? (
        <Modal title={editingId ? "Edit Service Record" : "Form Service Record"} onClose={() => setShowForm(false)}>
          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-4 md:grid-cols-2">
              {!editingId && <Field label="Pilih Ruangan">
                <Select value={assetRoomId} onChange={(event) => {
                  setAssetRoomId(event.target.value);
                  setForm((prev) => ({ ...prev, assetId: "" }));
                }}>
                  <option value="">Semua ruangan</option>
                  {assetRooms.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </Field>}
              {!editingId && <Field label="Cari Kode Aset">
                <Input placeholder="Ketik kode atau nama aset..." value={assetSearch} onChange={(event) => {
                  setAssetSearch(event.target.value);
                  setForm((prev) => ({ ...prev, assetId: "" }));
                }} />
              </Field>}
              {assetLoadError && !editingId && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red-700 md:col-span-2">
                Daftar aset belum dapat dimuat.
                <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>Coba Lagi</Button>
              </div>}
              <div className={editingId ? undefined : "md:col-span-2"}><Field label="Kode Aset">
                {editingId ? <Input value={selectedAsset?.assetCode || "-"} readOnly /> : (
                <Select value={form.assetId} onChange={(event) => setForm((prev) => ({ ...prev, assetId: event.target.value }))} required disabled={loading || !matchingAssets.length}>
                  <option value="">{matchingAssets.length ? "Pilih aset" : "Tidak ada aset yang cocok"}</option>
                  {matchingAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.assetCode} — {asset.assetName}
                    </option>
                  ))}
                </Select>)}
              </Field></div>
              {selectedAsset && <>
                <div className={editingId ? "min-w-0" : "min-w-0 md:col-span-2"}>
                  <AssetDetail label="Nama Barang" value={selectedAsset.assetName} />
                </div>
                <AssetDetail label="Nama Unit" value={selectedAsset.unit?.name || "Belum ditentukan"} />
                <AssetDetail label="Nama Ruangan" value={selectedAsset.room?.name || "Belum ditentukan"} />
              </>}
            </div>
            <div className="grid gap-4 border-t border-slate-200 pt-4 md:grid-cols-2">
              <Field label="Jenis (Type)">
                <Select value={form.type} onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))} required disabled={!!editingId}>
                  <option value="PREVENTIVE">PREVENTIVE (Pemeliharaan Berkala)</option>
                  <option value="CORRECTIVE">CORRECTIVE (Perbaikan Kerusakan)</option>
                </Select>
              </Field>
              <Field label="Status">
                <Select value={form.status} onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value, completedDate: event.target.value === "SELESAI" ? (prev.completedDate || todayLocal()) : "" }))} required>
                  <option value="TERJADWAL">TERJADWAL</option>
                  <option value="SEDANG_DIKERJAKAN">SEDANG DIKERJAKAN</option>
                  <option value="SELESAI">SELESAI</option>
                  <option value="DIBATALKAN">DIBATALKAN</option>
                </Select>
              </Field>
              <div className="md:col-span-2"><Field label="Teknisi Pelaksana">
                <Input type="text" placeholder="Nama teknisi" value={form.technicianName} onChange={(event) => setForm((prev) => ({ ...prev, technicianName: event.target.value }))} />
              </Field></div>
              <Field label="Tanggal Dijadwalkan">
                <Input type="date" value={form.scheduledDate} onChange={(event) => setForm((prev) => ({ ...prev, scheduledDate: event.target.value }))} required={validateDates && form.type === "PREVENTIVE"} />
              </Field>
              <Field label="Tanggal Selesai">
                <Input type="date" value={form.completedDate} onChange={(event) => setForm((prev) => ({ ...prev, completedDate: event.target.value }))} required={validateDates && form.status === "SELESAI"} disabled={form.status !== "SELESAI"} />
              </Field>
              {legacyDateIssue && <div className="grid justify-items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 md:col-span-2">
                Status dan tanggal pada catatan lama perlu diperiksa. Data asli tetap tersimpan saat catatan atau teknisi diedit.
                {form.status !== "SELESAI" && form.completedDate && <Button type="button" variant="outline" onClick={() => setForm((prev) => ({ ...prev, completedDate: "" }))}>
                  Kosongkan tanggal selesai
                </Button>}
              </div>}
            </div>

            {form.type === "CORRECTIVE" && (
              <div className="grid gap-4 md:grid-cols-2 border-t border-slate-200 pt-4">
                <div className="md:col-span-2">
                  <span className="text-sm font-semibold text-slate-800">Detail Perbaikan</span>
                </div>
                <Field label="Gejala / Keluhan">
                  <Textarea value={form.symptoms} onChange={(event) => setForm((prev) => ({ ...prev, symptoms: event.target.value }))} placeholder="Jelaskan kendala atau keluhan..." />
                </Field>
                <Field label="Tindakan Perbaikan">
                  <Textarea value={form.actionTaken} onChange={(event) => setForm((prev) => ({ ...prev, actionTaken: event.target.value }))} placeholder="Langkah perbaikan yang dilakukan..." />
                </Field>
                <div className="md:col-span-2"><Field label="Komponen Diganti">
                  <Input type="text" value={form.replacedComponents} onChange={(event) => setForm((prev) => ({ ...prev, replacedComponents: event.target.value }))} placeholder="RAM, HDD, Keyboard..." />
                </Field></div>
              </div>
            )}

            <div className="grid items-start gap-4 md:grid-cols-2 border-t pt-4">
               <Field label="Total Biaya (Rp)">
                <Input type="number" min="0" value={form.cost} onChange={(event) => setForm((prev) => ({ ...prev, cost: event.target.value }))} />
              </Field>
              <Field label="Catatan Tambahan">
                <Textarea value={form.notes} onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))} />
              </Field>
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Batal</Button>
              <Button type="submit" disabled={saving || !form.assetId}>Simpan Record</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <CardTitle>Riwayat Layanan</CardTitle>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Log lengkap perawatan dan perbaikan aset IT.</p>
            </div>
            <Badge tone="info">{filteredRows.length} tampil</Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3">
          <SearchBar
            search={search}
            onSearchChange={setSearch}
            placeholder="Cari aset, teknisi, tindakan..."
            onReset={() => { setSearch(""); setTypeFilter("ALL"); setStatusFilter("ALL"); setUnitFilter(""); setRoomFilter(""); setVisibleCount(10); }}
            filters={
              <>
                <SearchFilter
                  value={typeFilter}
                  onChange={setTypeFilter}
                  options={[
                    { value: "ALL", label: "Semua Jenis" },
                    { value: "PREVENTIVE", label: "Preventive" },
                    { value: "CORRECTIVE", label: "Corrective" }
                  ]}
                />
                <SearchFilter
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: "ALL", label: "Semua Status" },
                    { value: "TERJADWAL", label: "Terjadwal" },
                    { value: "SEDANG_DIKERJAKAN", label: "Dikerjakan" },
                    { value: "SELESAI", label: "Selesai" },
                    { value: "DIBATALKAN", label: "Dibatalkan" }
                  ]}
                />
              </>
            }
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <Select aria-label="Filter unit" className="h-9" value={unitFilter} onChange={(event) => {
              setUnitFilter(event.target.value);
              setRoomFilter("");
              setVisibleCount(10);
            }}>
              <option value="">Semua unit</option>
              {recordUnits.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </Select>
            <Select aria-label="Filter ruangan" className="h-9" value={roomFilter} onChange={(event) => {
              setRoomFilter(event.target.value);
              setVisibleCount(10);
            }}>
              <option value="">Semua ruangan</option>
              {recordRooms.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </div>

          {loading ? <TableSkeleton /> : null}
          {!loading && loadError ? <div className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>{loadError}</span><Button type="button" variant="outline" onClick={() => void load()}>Coba Lagi</Button></div> : null}
          {!loading && !loadError && !rows.length ? <EmptyPanel title="Belum ada record" description="Belum ada riwayat service yang tercatat." /> : null}
          {!loading && !loadError && rows.length > 0 && !filteredRows.length ? <EmptyPanel title="Tidak ada record yang cocok" description="Ubah pencarian atau filter untuk melihat record lain." /> : null}
          {!loading && !loadError && filteredRows.length > 0 && (
            <div className="grid gap-3">
              {filteredRows.slice(0, visibleCount).map((row) => (
                <ServiceRecordItem key={row.id} row={row} onEdit={canUpdate ? () => openForm(row) : undefined} />
              ))}
            </div>
          )}
          {visibleCount < filteredRows.length ? (
            <div className="mt-4 flex justify-center">
              <Button variant="outline" onClick={() => setVisibleCount((prev) => prev + 10)}>
                Tampilkan Lebih Banyak ({filteredRows.length - visibleCount} item tersisa)
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </PageStack>
  );
}

function locationOptions(
  assets: Array<{ unit?: { id: string; name: string } | null; room?: { id: string; name: string } | null } | null>,
  field: "unit" | "room"
) {
  const options = new Map<string, string>();
  for (const asset of assets) {
    const location = asset?.[field];
    if (!location) continue;
    options.set(location.id, field === "room" && asset?.unit ? `${location.name} — ${asset.unit.name}` : location.name);
  }
  return Array.from(options, ([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "id"));
}

function AssetDetail({ label, value }: { label: string; value: string }) {
  return (
    <dl className="grid min-w-0 content-start gap-1.5" aria-live="polite">
      <dt className="text-[13px] font-medium text-slate-700">{label}</dt>
      <dd className="min-h-10 min-w-0 break-words rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm leading-6 text-slate-800">{value}</dd>
    </dl>
  );
}

function ServiceRecordItem({ row, onEdit }: { row: any; onEdit?: () => void }) {
  const isCorrective = row.type === "CORRECTIVE";
  return (
    <article className="grid max-w-full gap-3 overflow-hidden rounded-md border bg-white p-4 shadow-panel">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
             <Badge tone={isCorrective ? "danger" : "info"}>{row.type}</Badge>
             <Badge tone={row.status === "SELESAI" ? "success" : row.status === "DIBATALKAN" ? "danger" : "warning"}>
               {humanizeEnum(row.status)}
             </Badge>
             <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
               {row.completedDate ? formatDate(row.completedDate) : row.scheduledDate ? formatDate(row.scheduledDate) : "Belum ada tgl"}
             </span>
          </div>
          <h3 className="mt-2 break-words text-sm font-bold leading-snug text-slate-950">
            {row.asset?.assetCode || "-"} / {row.asset?.assetName || "-"}
          </h3>
          <p className="mt-1 text-xs text-slate-700">Unit: {row.asset?.unit?.name || "—"} · Ruangan: {row.asset?.room?.name || "—"}</p>
          <div className="mt-1 text-xs text-muted-foreground font-semibold">
             Teknisi: {row.technicianName || "-"} | Biaya: Rp {Number(row.cost).toLocaleString("id-ID")}
          </div>
        </div>
        {onEdit && <Button type="button" variant="outline" onClick={onEdit}>Edit Record</Button>}
      </div>
      <div className="mt-2 grid gap-3 md:grid-cols-2 rounded-md border bg-slate-50 p-3">
         {isCorrective ? (
           <>
             <div>
                <span className="text-xs font-bold text-slate-400 block mb-1">Gejala/Keluhan:</span>
                <span className="text-sm font-semibold text-slate-800">{row.symptoms || "-"}</span>
             </div>
             <div>
                <span className="text-xs font-bold text-slate-400 block mb-1">Tindakan/Penggantian:</span>
                <span className="text-sm font-semibold text-slate-800">{row.actionTaken || "-"} {row.replacedComponents ? `(${row.replacedComponents})` : ""}</span>
             </div>
           </>
         ) : (
           <div className="md:col-span-2">
             <span className="text-xs font-bold text-slate-400 block mb-1">Catatan Pemeliharaan:</span>
             <span className="text-sm font-semibold text-slate-800">{row.notes || "Tidak ada catatan."}</span>
           </div>
         )}
      </div>
      {isCorrective && row.notes && <p className="text-sm text-slate-700"><strong>Catatan:</strong> {row.notes}</p>}
    </article>
  );
}
