"use client";
import * as React from "react";
import Link from "next/link";
import { SearchCheck, Plus, Pencil, Trash2, CalendarRange } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { NeedsAssessment, NeedsAssessmentItem } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { rekapKebutuhan } from "@/lib/engine/analysis";
import { kumpulkanKebutuhan } from "@/lib/engine/program";
import { BIDANG } from "@/lib/constants";
import { fmtTanggal, inRange, rentangTahunAjaran, todayStr } from "@/lib/utils";
import { KelasStacked } from "@/components/charts";

export default function AnalisisPage() {
  const { user, db, run, school } = useData();
  const { cases } = useScoped();
  const confirm = useConfirm();
  const ta = rentangTahunAjaran(school.tahun_ajaran_aktif);
  const [mulai, setMulai] = React.useState(ta.mulai);
  const [selesai, setSelesai] = React.useState(todayStr());
  const [kelas, setKelas] = React.useState("");
  const [edit, setEdit] = React.useState<Partial<NeedsAssessment> | null>(null);
  if (!user || !can(user, "cases.view")) return <Forbidden />;
  const filtered = cases.filter((c) => inRange(c.tanggal_kejadian, mulai, selesai) && (!kelas || c.kelas === kelas));
  const rekap = rekapKebutuhan(filtered);
  const prioritas = kumpulkanKebutuhan(db, { tahun_ajaran: school.tahun_ajaran_aktif, sasaran_kelas: kelas || undefined });
  const kelasList = [...new Set(db.students.map((s) => s.kelas))].sort();
  const chart = (kelas ? [kelas] : kelasList).map((k) => ({ kelas: k, ...Object.fromEntries(BIDANG.map((b) => [b, filtered.filter((c) => c.kelas === k && c.bidang === b).length])) }));

  return (
    <>
      <PageHeader title="Analisis Kebutuhan" description="Analisis kebutuhan siswa dari catatan kasus dan asesmen kebutuhan (AKPD/DCM/ITP) sebagai dasar program BK" icon={SearchCheck}
        actions={<Button asChild variant="outline"><Link href="/program-tahunan?generate=1"><CalendarRange /> Susun program dari data ini</Link></Button>} />
      <Card className="mb-4"><CardContent className="grid gap-2 pt-4 sm:grid-cols-3">
        <Field label="Dari"><Input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} /></Field>
        <Field label="Sampai"><Input type="date" value={selesai} onChange={(e) => setSelesai(e.target.value)} /></Field>
        <Field label="Kelas"><Select value={kelas} onChange={(e) => setKelas(e.target.value)}><option value="">Semua kelas</option>{kelasList.map((k) => <option key={k}>{k}</option>)}</Select></Field>
      </CardContent></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Rekap kebutuhan dari kasus</CardTitle><CardDescription>{filtered.length} kasus pada periode terpilih</CardDescription></CardHeader><CardContent>
          {rekap.length === 0 ? <Empty text="Tidak ada kasus pada periode ini." /> : <Table><THead><TR><TH>Kategori</TH><TH>Bidang</TH><TH>Jumlah</TH><TH>Kebutuhan utama</TH></TR></THead><TBody>{rekap.map((r) => <TR key={r.kategori}><TD className="font-medium">{r.kategori}</TD><TD>{r.bidang}</TD><TD className="tabular-nums">{r.jumlah}</TD><TD className="text-xs">{r.kebutuhan[0]}</TD></TR>)}</TBody></Table>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Sebaran per kelas dan bidang</CardTitle></CardHeader><CardContent><KelasStacked data={chart} /></CardContent></Card>
      </div>
      <Card className="mt-4"><CardHeader><CardTitle>Prioritas kebutuhan (kasus + asesmen)</CardTitle><CardDescription>Skor gabungan: jumlah kasus × 10 + persentase butir asesmen. Dipakai generator program BK.</CardDescription></CardHeader><CardContent>
        {prioritas.length === 0 ? <Empty text="Belum ada data." /> : <Table><THead><TR><TH>#</TH><TH>Kebutuhan</TH><TH>Bidang</TH><TH>Skor</TH><TH>Sumber data</TH></TR></THead><TBody>{prioritas.slice(0, 10).map((n, i) => <TR key={n.kategori}><TD>{i + 1}</TD><TD className="font-medium">{n.kategori}</TD><TD>{n.bidang}</TD><TD className="tabular-nums">{n.skor}</TD><TD className="text-xs text-muted-foreground">{n.sumber}</TD></TR>)}</TBody></Table>}
      </CardContent></Card>
      <Card className="mt-4">
        <CardHeader className="flex-row items-center justify-between"><div><CardTitle>Asesmen kebutuhan</CardTitle><CardDescription>Hasil instrumen per kelas (dimasukkan guru BK)</CardDescription></div>{can(user, "cases.manage") && <Button size="sm" onClick={() => setEdit({ instrumen: "AKPD", tanggal: todayStr(), hasil: [{ bidang: "Belajar", kebutuhan: "Motivasi belajar", persentase: 50 }] })}><Plus /> Tambah</Button>}</CardHeader>
        <CardContent>{db.needs_assessments.length === 0 ? <Empty text="Belum ada asesmen." /> : <Table><THead><TR><TH>Judul</TH><TH>Instrumen</TH><TH>Kelas</TH><TH>Tanggal</TH><TH>Butir kebutuhan</TH><TH /></TR></THead><TBody>{db.needs_assessments.map((n) => (
          <TR key={n.id}><TD className="font-medium">{n.judul}</TD><TD>{n.instrumen}</TD><TD>{n.kelas}</TD><TD>{fmtTanggal(n.tanggal)}</TD><TD className="text-xs">{n.hasil.map((h) => `${h.kebutuhan} ${h.persentase}%`).join("; ")}</TD>
            <TD className="text-right">{can(user, "cases.manage") && <div className="flex justify-end"><Button size="icon" variant="ghost" onClick={() => setEdit(n)} aria-label="Edit"><Pencil /></Button><Button size="icon" variant="ghost" className="text-destructive" aria-label="Hapus" onClick={async () => (await confirm({ title: "Hapus asesmen?", message: n.judul })) && run((r) => r.deleteNeedsAssessment(n.id), "Dihapus.")}><Trash2 /></Button></div>}</TD></TR>))}</TBody></Table>}</CardContent>
      </Card>
      {edit && <NeedsDialog initial={edit} kelasList={kelasList} onClose={() => setEdit(null)} />}
    </>
  );
}

function NeedsDialog({ initial, kelasList, onClose }: { initial: Partial<NeedsAssessment>; kelasList: string[]; onClose: () => void }) {
  const { run } = useData();
  const [f, setF] = React.useState(initial);
  const setItem = (i: number, v: Partial<NeedsAssessmentItem>) => setF({ ...f, hasil: f.hasil!.map((x, j) => (j === i ? { ...x, ...v } : x)) });
  const save = () => { if (run((r) => r.saveNeedsAssessment(f), "Asesmen disimpan.") !== undefined) onClose(); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={initial.id ? "Edit asesmen kebutuhan" : "Tambah asesmen kebutuhan"} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Judul" required className="sm:col-span-2"><Input value={f.judul ?? ""} onChange={(e) => setF({ ...f, judul: e.target.value })} /></Field>
          <Field label="Instrumen"><Input value={f.instrumen ?? ""} onChange={(e) => setF({ ...f, instrumen: e.target.value })} /></Field>
          <Field label="Kelas" required><Select value={f.kelas ?? ""} onChange={(e) => setF({ ...f, kelas: e.target.value })}><option value="">— pilih —</option><option value="Semua">Semua kelas</option>{kelasList.map((k) => <option key={k}>{k}</option>)}</Select></Field>
          <Field label="Tanggal" required><Input type="date" value={f.tanggal ?? ""} onChange={(e) => setF({ ...f, tanggal: e.target.value })} /></Field>
          <Field label="Jumlah responden"><Input type="number" min={0} value={f.jumlah_responden ?? 0} onChange={(e) => setF({ ...f, jumlah_responden: Number(e.target.value) })} /></Field>
          <div className="space-y-2 sm:col-span-2"><p className="text-sm font-medium">Butir kebutuhan (% siswa yang memilih)</p>
            {f.hasil!.map((h, i) => <div key={i} className="flex gap-2"><Select className="w-32" value={h.bidang} onChange={(e) => setItem(i, { bidang: e.target.value as NeedsAssessmentItem["bidang"] })}>{BIDANG.map((b) => <option key={b}>{b}</option>)}</Select><Input value={h.kebutuhan} onChange={(e) => setItem(i, { kebutuhan: e.target.value })} className="flex-1" /><Input type="number" min={0} max={100} className="w-20" value={h.persentase} onChange={(e) => setItem(i, { persentase: Number(e.target.value) })} /><Button size="icon" variant="ghost" onClick={() => setF({ ...f, hasil: f.hasil!.filter((_, j) => j !== i) })} aria-label="Hapus"><Trash2 /></Button></div>)}
            <Button size="sm" variant="outline" onClick={() => setF({ ...f, hasil: [...f.hasil!, { bidang: "Pribadi", kebutuhan: "", persentase: 0 }] })}><Plus /> Tambah butir</Button></div>
          <Field label="Catatan" className="sm:col-span-2"><Textarea value={f.catatan ?? ""} onChange={(e) => setF({ ...f, catatan: e.target.value })} /></Field>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={save}>Simpan</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
