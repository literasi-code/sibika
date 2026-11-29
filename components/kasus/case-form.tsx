"use client";
import * as React from "react";
import { Paperclip, X } from "lucide-react";
import type { Case } from "@/lib/data/types";
import { useData, useScoped } from "@/lib/data/store";
import { BIDANG, KATEGORI, STATUS_KASUS, SUMBER_INFORMASI, URGENSI } from "@/lib/constants";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { SafetyAlert } from "@/components/ui/misc";
import { detectSafety } from "@/lib/engine/analysis";
import { uploadFile } from "@/lib/files";
import { fmtBytes, todayStr } from "@/lib/utils";

export function CaseForm({ initial, onSaved, onCancel }: { initial: Partial<Case>; onSaved: (c: Case) => void; onCancel: () => void }) {
  const { run, school, toast } = useData();
  const { students } = useScoped();
  const [f, setF] = React.useState<Partial<Case>>({ tanggal_kejadian: todayStr(), urgensi: "sedang", status: "Baru", lampiran: [], ...initial });
  const [busy, setBusy] = React.useState(false);
  const set = <K extends keyof Case>(k: K, v: Case[K]) => setF((p) => ({ ...p, [k]: v }));
  const tx = (k: keyof Case) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value as never);
  const st = students.find((s) => s.id === f.student_id);
  const kategoriOpts = KATEGORI.filter((k) => !f.bidang || k.bidang === f.bidang || k.nama === "Permasalahan lainnya" || k.nama === f.kategori);
  const safety = detectSafety({ deskripsi: f.deskripsi ?? "", hasil_observasi: f.hasil_observasi ?? "", hasil_wawancara: f.hasil_wawancara ?? "", faktor_pendukung: f.faktor_pendukung ?? "", urgensi: f.urgensi ?? "sedang", indikasi_keselamatan: !!f.indikasi_keselamatan });

  const attach = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    try {
      const added = [];
      for (const file of Array.from(files)) added.push(await uploadFile(file, school.id));
      set("lampiran", [...(f.lampiran ?? []), ...added]);
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  const save = () => {
    const c = run((r) => {
      const saved = r.saveCase(f);
      for (const l of saved.lampiran.filter((l) => !(initial.lampiran ?? []).some((x) => x.id === l.id))) {
        r.addDocument({ nama: l.nama, kategori: "Lampiran kasus", ref_type: "case", ref_id: saved.id, rahasia: true, tipe: l.tipe, ukuran: l.ukuran, storage_path: l.path });
      }
      return saved;
    }, initial.id ? "Kasus diperbarui." : "Kasus berhasil dicatat.");
    if (c) onSaved(c);
  };

  return (
    <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Nomor kasus" hint="Dibuat otomatis saat disimpan"><Input value={f.nomor_kasus ?? "(otomatis)"} disabled /></Field>
        <Field label="Tanggal kejadian" required><Input type="date" value={f.tanggal_kejadian ?? ""} onChange={tx("tanggal_kejadian")} max={todayStr()} /></Field>
        <Field label="Nama siswa" required className="lg:col-span-2">
          <Select value={f.student_id ?? ""} onChange={(e) => { const s = students.find((x) => x.id === e.target.value); setF((p) => ({ ...p, student_id: e.target.value, kelas: s?.kelas ?? "" })); }}>
            <option value="">— pilih siswa —</option>
            {[...students].sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama)).map((s) => <option key={s.id} value={s.id}>{s.kelas} · {s.nama} ({s.nis})</option>)}
          </Select>
        </Field>
        <Field label="Kelas"><Input value={st?.kelas ?? f.kelas ?? ""} disabled /></Field>
        <Field label="Sumber informasi"><Select value={f.sumber_informasi ?? ""} onChange={tx("sumber_informasi")}><option value="">— pilih —</option>{SUMBER_INFORMASI.map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Lokasi kejadian"><Input value={f.lokasi ?? ""} onChange={tx("lokasi")} /></Field>
        <Field label="Tingkat urgensi"><Select value={f.urgensi} onChange={tx("urgensi")}>{URGENSI.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}</Select></Field>
        <Field label="Bidang permasalahan" required><Select value={f.bidang ?? ""} onChange={tx("bidang")}><option value="">— pilih —</option>{BIDANG.map((b) => <option key={b}>{b}</option>)}</Select></Field>
        <Field label="Kategori permasalahan" required><Select value={f.kategori ?? ""} onChange={(e) => { const k = KATEGORI.find((x) => x.nama === e.target.value); setF((p) => ({ ...p, kategori: e.target.value, bidang: p.bidang || k?.bidang })); }}><option value="">— pilih —</option>{kategoriOpts.map((k) => <option key={k.nama}>{k.nama}</option>)}</Select></Field>
        <Field label="Status kasus"><Select value={f.status} onChange={tx("status")}>{STATUS_KASUS.map((s) => <option key={s}>{s}</option>)}</Select></Field>
      </section>
      <section className="grid gap-3 lg:grid-cols-2">
        <Field label="Deskripsi kasus" required hint="Tuliskan fakta yang diketahui, hindari label atau penilaian."><Textarea rows={4} value={f.deskripsi ?? ""} onChange={tx("deskripsi")} /></Field>
        <Field label="Hasil observasi"><Textarea rows={4} value={f.hasil_observasi ?? ""} onChange={tx("hasil_observasi")} /></Field>
        <Field label="Hasil wawancara"><Textarea rows={4} value={f.hasil_wawancara ?? ""} onChange={tx("hasil_wawancara")} /></Field>
        <Field label="Faktor pendukung yang teridentifikasi"><Textarea rows={4} value={f.faktor_pendukung ?? ""} onChange={tx("faktor_pendukung")} /></Field>
        <Field label="Tindakan awal"><Textarea rows={3} value={f.tindakan_awal ?? ""} onChange={tx("tindakan_awal")} /></Field>
        <Field label="Rencana tindak lanjut"><Textarea rows={3} value={f.rencana_tindak_lanjut ?? ""} onChange={tx("rencana_tindak_lanjut")} /></Field>
        <Field label="Jadwal tindak lanjut" hint="Otomatis masuk ke kalender dan agenda tindak lanjut"><Input type="date" value={f.jadwal_tindak_lanjut ?? ""} onChange={(e) => set("jadwal_tindak_lanjut", e.target.value || null)} /></Field>
        <div className="space-y-2">
          <Field label="Lampiran dokumen (opsional, maks. 5 MB)">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><Paperclip className="h-4 w-4" /> {busy ? "Mengunggah…" : "Tambah lampiran"}
              <input type="file" multiple className="hidden" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" onChange={(e) => attach(e.target.files)} disabled={busy} /></label>
          </Field>
          {(f.lampiran ?? []).map((l) => <div key={l.id} className="flex items-center gap-2 text-sm"><Paperclip className="h-3.5 w-3.5" /><span className="truncate">{l.nama}</span><span className="text-xs text-muted-foreground">{fmtBytes(l.ukuran)}</span><button onClick={() => set("lampiran", (f.lampiran ?? []).filter((x) => x.id !== l.id))} aria-label="Hapus lampiran"><X className="h-3.5 w-3.5" /></button></div>)}
        </div>
      </section>
      <section className="space-y-2 rounded-lg border p-3">
        <Checkbox checked={!!f.rahasia} onChange={(v) => set("rahasia", v)} label={<><b>Kasus sangat rahasia</b> — hanya dapat dibuka oleh konselor penanggung jawab.</>} />
        <Checkbox checked={!!f.indikasi_keselamatan} onChange={(v) => set("indikasi_keselamatan", v)} label={<><b>Terdapat indikasi ancaman keselamatan siswa</b> — tandai agar segera ditinjau sesuai prosedur perlindungan anak.</>} />
      </section>
      {safety.terindikasi && <SafetyAlert reasons={safety.alasan} />}
      <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={onCancel}>Batal</Button><Button onClick={save} disabled={busy}>Simpan kasus</Button></div>
    </div>
  );
}
