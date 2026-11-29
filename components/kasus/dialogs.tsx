"use client";
import * as React from "react";
import type { Case, Evaluation, FollowUp, IndikatorNilai, JenisRPL, Program } from "@/lib/data/types";
import { useData } from "@/lib/data/store";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { JENIS_RPL } from "@/lib/constants";
import { addDays, todayStr } from "@/lib/utils";
import { Plus, Trash2 } from "lucide-react";

export function FollowUpDialog({ initial, onClose }: { initial: Partial<FollowUp>; onClose: () => void }) {
  const { run } = useData();
  const [f, setF] = React.useState<Partial<FollowUp>>({ tanggal: addDays(todayStr(), 7), waktu: "10:00", jenis: "Sesi lanjutan", status: "terjadwal", ...initial });
  const save = () => { if (run((r) => r.scheduleFollowUp(f), "Tindak lanjut disimpan dan masuk kalender.")) onClose(); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={initial.id ? "Perbarui tindak lanjut" : "Jadwalkan tindak lanjut"}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tanggal" required><Input type="date" value={f.tanggal ?? ""} onChange={(e) => setF({ ...f, tanggal: e.target.value })} /></Field>
          <Field label="Waktu"><Input type="time" value={f.waktu ?? ""} onChange={(e) => setF({ ...f, waktu: e.target.value })} /></Field>
          <Field label="Jenis tindak lanjut" required className="sm:col-span-2"><Select value={f.jenis} onChange={(e) => setF({ ...f, jenis: e.target.value })}>{["Sesi lanjutan", "Monitoring perkembangan", "Konsultasi orang tua", "Konferensi kasus", "Koordinasi rujukan", "Kunjungan rumah", "Koordinasi wali kelas"].map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="Deskripsi" className="sm:col-span-2"><Textarea value={f.deskripsi ?? ""} onChange={(e) => setF({ ...f, deskripsi: e.target.value })} /></Field>
          <Field label="Penanggung jawab"><Input value={f.penanggung_jawab ?? ""} onChange={(e) => setF({ ...f, penanggung_jawab: e.target.value })} placeholder="(default: Anda)" /></Field>
          <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as FollowUp["status"] })}><option value="terjadwal">Terjadwal</option><option value="selesai">Selesai</option><option value="batal">Batal</option></Select></Field>
          {f.status === "selesai" && <Field label="Hasil tindak lanjut" className="sm:col-span-2"><Textarea value={f.hasil ?? ""} onChange={(e) => setF({ ...f, hasil: e.target.value })} /></Field>}
          <div className="sm:col-span-2"><Checkbox checked={!!f.terlihat_wali_kelas} onChange={(v) => setF({ ...f, terlihat_wali_kelas: v })} label="Bagikan jadwal tindak lanjut ini ke wali kelas (tanpa isi konseling)" /></div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={save}>Simpan</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AddToProgramDialog({ recId, onClose }: { recId: string; onClose: () => void }) {
  const { run, db } = useData();
  const progs: Program[] = [...db.annual_programs, ...db.semester_programs];
  const [pid, setPid] = React.useState(progs[0]?.id ?? "");
  const [waktu, setWaktu] = React.useState("Sesuai kebutuhan (insidental)");
  const p = progs.find((x) => x.id === pid);
  const save = () => { if (p && run((r) => r.addRecommendationToProgram(recId, p, waktu), "Ditambahkan ke program BK.")) onClose(); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Tambahkan ke Program BK" description="Rekomendasi menjadi baris baru pada tabel program. Program yang sudah disahkan akan kembali berstatus draf dan perlu pengesahan ulang.">
        {progs.length === 0 ? <p className="text-sm">Belum ada program. Buat program di menu Program Tahunan/Semester.</p> : (
          <div className="space-y-3">
            <Field label="Program"><Select value={pid} onChange={(e) => setPid(e.target.value)}>{progs.map((x) => <option key={x.id} value={x.id}>{x.judul} ({x.status})</option>)}</Select></Field>
            <Field label="Waktu pelaksanaan"><Input value={waktu} onChange={(e) => setWaktu(e.target.value)} /></Field>
          </div>)}
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={save} disabled={!p}>Tambahkan</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RPLJenisDialog({ defaultJenis, onPick, onClose }: { defaultJenis: JenisRPL; onPick: (j: JenisRPL) => void; onClose: () => void }) {
  const [j, setJ] = React.useState<JenisRPL>(defaultJenis);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Buat RPL" description="RPL disusun otomatis dari kasus dan rekomendasi yang disetujui, lalu dapat diedit.">
        <Field label="Jenis RPL"><Select value={j} onChange={(e) => setJ(e.target.value as JenisRPL)}>{JENIS_RPL.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select></Field>
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={() => onPick(j)}>Buat RPL</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EvaluationDialog({ initial, cases, onClose }: { initial: Partial<Evaluation>; cases?: Case[]; onClose: () => void }) {
  const { run, db } = useData();
  const lastInd = db.evaluations.filter((e) => e.case_id && e.case_id === initial.case_id).sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0]?.indikator;
  const [f, setF] = React.useState<Partial<Evaluation>>({ tanggal: todayStr(), ketercapaian: "sebagian", indikator: lastInd?.map((i) => ({ ...i })) ?? [{ nama: "Indikator utama", nilai: 3 }], ...initial });
  const setInd = (i: number, v: Partial<IndikatorNilai>) => setF({ ...f, indikator: f.indikator!.map((x, j) => (j === i ? { ...x, ...v } : x)) });
  const save = () => { if (run((r) => r.saveEvaluation(f), "Evaluasi disimpan.") !== undefined) onClose(); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={initial.id ? "Edit evaluasi" : "Catat evaluasi perkembangan"} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          {cases && <Field label="Kasus" required className="sm:col-span-2"><Select value={f.case_id ?? ""} onChange={(e) => { const c = cases.find((x) => x.id === e.target.value); setF({ ...f, case_id: c?.id ?? null, student_id: c?.student_id }); }}><option value="">— pilih kasus —</option>{cases.map((c) => <option key={c.id} value={c.id}>{c.nomor_kasus} · {db.students.find((s) => s.id === c.student_id)?.nama} · {c.kategori}</option>)}</Select></Field>}
          <Field label="Tanggal" required><Input type="date" value={f.tanggal ?? ""} onChange={(e) => setF({ ...f, tanggal: e.target.value })} /></Field>
          <Field label="Ketercapaian tujuan"><Select value={f.ketercapaian} onChange={(e) => setF({ ...f, ketercapaian: e.target.value as Evaluation["ketercapaian"] })}><option value="belum">Belum tercapai</option><option value="sebagian">Tercapai sebagian</option><option value="tercapai">Tercapai</option></Select></Field>
          <Field label="Catatan perkembangan" required className="sm:col-span-2" hint="Catat perilaku/fakta yang teramati."><Textarea value={f.catatan_perkembangan ?? ""} onChange={(e) => setF({ ...f, catatan_perkembangan: e.target.value })} /></Field>
          <Field label="Hasil evaluasi"><Textarea value={f.hasil_evaluasi ?? ""} onChange={(e) => setF({ ...f, hasil_evaluasi: e.target.value })} /></Field>
          <Field label="Umpan balik siswa"><Textarea value={f.umpan_balik_siswa ?? ""} onChange={(e) => setF({ ...f, umpan_balik_siswa: e.target.value })} /></Field>
          <div className="space-y-2 sm:col-span-2">
            <p className="text-sm font-medium">Indikator yang ditetapkan guru (skala 1–5)</p>
            <p className="text-xs text-muted-foreground">Nilai indikator hanya untuk memantau ketercapaian tujuan layanan — tidak untuk melabeli kepribadian atau menentukan hukuman.</p>
            {f.indikator!.map((ind, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input value={ind.nama} onChange={(e) => setInd(i, { nama: e.target.value })} className="flex-1" aria-label="Nama indikator" />
                <Select value={ind.nilai} onChange={(e) => setInd(i, { nilai: Number(e.target.value) })} className="w-20" aria-label="Nilai">{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</Select>
                <Button size="icon" variant="ghost" onClick={() => setF({ ...f, indikator: f.indikator!.filter((_, j) => j !== i) })} aria-label="Hapus indikator"><Trash2 /></Button>
              </div>))}
            <Button size="sm" variant="outline" onClick={() => setF({ ...f, indikator: [...f.indikator!, { nama: "", nilai: 3 }] })}><Plus /> Tambah indikator</Button>
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={save}>Simpan</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { JENIS_RPL };
