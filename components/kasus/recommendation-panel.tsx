"use client";
import * as React from "react";
import { CheckCircle2, XCircle, Pencil, Save, Info, Trash2 } from "lucide-react";
import type { JenisLayanan, ServiceRecommendation } from "@/lib/data/types";
import { useData } from "@/lib/data/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { SafetyAlert } from "@/components/ui/misc";
import { useConfirm } from "@/components/ui/confirm";
import { BIDANG, DISCLAIMER_REKOMENDASI, JENIS_LAYANAN, KOMPONEN } from "@/lib/constants";
import { fmtTanggal } from "@/lib/utils";

const lines = (a: string[]) => a.join("\n");
const split = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export function RecommendationPanel({ rec, editing: startEdit = false, onEditDone }: { rec: ServiceRecommendation; editing?: boolean; onEditDone?: () => void }) {
  const { run, db } = useData();
  const confirm = useConfirm();
  const [editing, setEditing] = React.useState(startEdit);
  const [r, setR] = React.useState(rec);
  const [pilih, setPilih] = React.useState<JenisLayanan | "">(rec.jenis_terpilih ?? rec.jenis_layanan[0] ?? "");
  const [catatan, setCatatan] = React.useState(rec.catatan_guru);
  React.useEffect(() => { setR(rec); setPilih(rec.jenis_terpilih ?? rec.jenis_layanan[0] ?? ""); setCatatan(rec.catatan_guru); }, [rec]);
  React.useEffect(() => setEditing(startEdit), [startEdit]);
  const reviewer = db.profiles.find((p) => p.id === rec.reviewed_by);

  const save = () => { if (run((x) => x.saveRecommendation(r), "Rekomendasi disimpan.") !== undefined) { setEditing(false); onEditDone?.(); } };
  const decide = (k: "disetujui" | "ditolak") => run((x) => x.reviewRecommendation(rec.id, k, k === "disetujui" ? (pilih || null) as JenisLayanan | null : null, catatan), k === "disetujui" ? "Rekomendasi disetujui." : "Rekomendasi ditolak.");
  const del = async () => { if (await confirm({ title: "Hapus rekomendasi?", message: "Draf rekomendasi ini akan dihapus." })) run((x) => x.deleteRecommendation(rec.id), "Rekomendasi dihapus."); };

  const Item = ({ n, label, children }: { n: number; label: string; children: React.ReactNode }) => (
    <div className="grid gap-1 border-b py-2 last:border-0 sm:grid-cols-[220px_1fr]"><p className="text-sm font-medium text-muted-foreground">{n}. {label}</p><div className="text-sm">{children}</div></div>
  );
  const List = ({ a }: { a: string[] }) => <ul className="list-disc space-y-0.5 pl-4">{a.map((x) => <li key={x}>{x}</li>)}</ul>;

  return (
    <div className="space-y-3">
      {rec.peringatan_keselamatan && <SafetyAlert />}
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={rec.status === "disetujui" ? "accent" : rec.status === "ditolak" ? "destructive" : "warning"}>{rec.status === "draf" ? "Draf — menunggu tinjauan" : rec.status === "disetujui" ? "Disetujui" : "Ditolak"}</Badge>
        <Badge variant="muted">Sumber: {rec.sumber}</Badge>
        <span className="text-xs text-muted-foreground">Dibuat {fmtTanggal(rec.created_at)}{reviewer && ` · ditinjau ${reviewer.nama} ${fmtTanggal(rec.reviewed_at)}`}</span>
        <div className="ml-auto flex gap-1">
          {!editing && <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil /> Edit Rekomendasi</Button>}
          <Button size="sm" variant="ghost" className="text-destructive" onClick={del} aria-label="Hapus rekomendasi"><Trash2 /></Button>
        </div>
      </div>
      <p className="flex items-start gap-2 rounded-md bg-secondary/50 p-2 text-xs"><Info className="mt-0.5 h-4 w-4 shrink-0" />{DISCLAIMER_REKOMENDASI}</p>

      {editing ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="1. Ringkasan permasalahan" className="sm:col-span-2"><Textarea rows={5} value={r.ringkasan} onChange={(e) => setR({ ...r, ringkasan: e.target.value })} /></Field>
          <Field label="2. Identifikasi kebutuhan (satu per baris)"><Textarea rows={4} value={lines(r.kebutuhan)} onChange={(e) => setR({ ...r, kebutuhan: split(e.target.value) })} /></Field>
          <div className="grid gap-3">
            <Field label="3. Bidang layanan"><Select value={r.bidang} onChange={(e) => setR({ ...r, bidang: e.target.value as typeof r.bidang })}>{BIDANG.map((b) => <option key={b}>{b}</option>)}</Select></Field>
            <Field label="4. Komponen layanan"><Select value={r.komponen} onChange={(e) => setR({ ...r, komponen: e.target.value as typeof r.komponen })}>{KOMPONEN.map((b) => <option key={b}>{b}</option>)}</Select></Field>
          </div>
          <Field label="5. Alternatif jenis layanan">
            <div className="grid grid-cols-1 gap-1 rounded-md border p-2 sm:grid-cols-2">{JENIS_LAYANAN.map((j) => (
              <label key={j} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={r.jenis_layanan.includes(j)} onChange={(e) => setR({ ...r, jenis_layanan: e.target.checked ? [...r.jenis_layanan, j] : r.jenis_layanan.filter((x) => x !== j) })} />{j}</label>))}</div>
          </Field>
          <Field label="6. Tujuan layanan"><Textarea rows={4} value={r.tujuan} onChange={(e) => setR({ ...r, tujuan: e.target.value })} /></Field>
          <Field label="7. Alternatif strategi (satu per baris)"><Textarea rows={4} value={lines(r.strategi)} onChange={(e) => setR({ ...r, strategi: split(e.target.value) })} /></Field>
          <Field label="8. Usulan durasi layanan"><Input value={r.durasi} onChange={(e) => setR({ ...r, durasi: e.target.value })} /></Field>
          <Field label="9. Pihak yang dapat dilibatkan (satu per baris)"><Textarea rows={3} value={lines(r.pihak_terlibat)} onChange={(e) => setR({ ...r, pihak_terlibat: split(e.target.value) })} /></Field>
          <Field label="10. Indikator keberhasilan (satu per baris)"><Textarea rows={3} value={lines(r.indikator)} onChange={(e) => setR({ ...r, indikator: split(e.target.value) })} /></Field>
          <Field label="11. Rencana evaluasi"><Textarea rows={3} value={r.rencana_evaluasi} onChange={(e) => setR({ ...r, rencana_evaluasi: e.target.value })} /></Field>
          <Field label="12. Rekomendasi tindak lanjut"><Textarea rows={3} value={r.tindak_lanjut} onChange={(e) => setR({ ...r, tindak_lanjut: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 sm:col-span-2"><Button variant="outline" onClick={() => { setR(rec); setEditing(false); onEditDone?.(); }}>Batal</Button><Button onClick={save}><Save /> Simpan perubahan</Button></div>
        </div>
      ) : (
        <div className="rounded-lg border px-3">
          <Item n={1} label="Ringkasan permasalahan"><p className="whitespace-pre-wrap">{rec.ringkasan}</p></Item>
          <Item n={2} label="Identifikasi kebutuhan"><List a={rec.kebutuhan} /></Item>
          <Item n={3} label="Bidang layanan">{rec.bidang}</Item>
          <Item n={4} label="Komponen layanan">{rec.komponen}</Item>
          <Item n={5} label="Alternatif jenis layanan"><div className="flex flex-wrap gap-1">{rec.jenis_layanan.map((j) => <Badge key={j} variant={j === rec.jenis_terpilih ? "accent" : "outline"}>{j}</Badge>)}</div></Item>
          <Item n={6} label="Tujuan layanan">{rec.tujuan}</Item>
          <Item n={7} label="Alternatif strategi"><List a={rec.strategi} /></Item>
          <Item n={8} label="Usulan durasi">{rec.durasi}</Item>
          <Item n={9} label="Pihak yang dilibatkan"><List a={rec.pihak_terlibat} /></Item>
          <Item n={10} label="Indikator keberhasilan"><List a={rec.indikator} /></Item>
          <Item n={11} label="Rencana evaluasi">{rec.rencana_evaluasi}</Item>
          <Item n={12} label="Rekomendasi tindak lanjut">{rec.tindak_lanjut}</Item>
        </div>
      )}

      {!editing && (
        <div className="rounded-lg border bg-muted/30 p-3">
          <p className="mb-2 text-sm font-semibold">Validasi guru BK</p>
          <div className="grid gap-2 sm:grid-cols-[240px_1fr]">
            <Field label="Jenis layanan yang dipilih"><Select value={pilih} onChange={(e) => setPilih(e.target.value as JenisLayanan)}>{rec.jenis_layanan.map((j) => <option key={j}>{j}</option>)}</Select></Field>
            <Field label="Catatan guru (wajib bila menolak)"><Input value={catatan} onChange={(e) => setCatatan(e.target.value)} /></Field>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="accent" onClick={() => decide("disetujui")}><CheckCircle2 /> {rec.status === "disetujui" ? "Perbarui persetujuan" : "Setujui"}</Button>
            <Button variant="outline" className="text-destructive" onClick={() => decide("ditolak")}><XCircle /> Tolak</Button>
          </div>
        </div>
      )}
    </div>
  );
}
