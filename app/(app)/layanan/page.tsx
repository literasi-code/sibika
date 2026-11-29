"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { HandHeart, Plus, Pencil, Trash2, CheckCircle2 } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { CounselingService, JenisLayanan } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { JENIS_LAYANAN } from "@/lib/constants";
import { fmtTanggal, todayStr } from "@/lib/utils";

function Inner() {
  const { user, db, run } = useData();
  const { caseIds } = useScoped();
  const sp = useSearchParams();
  const confirm = useConfirm();
  const [tab, setTab] = React.useState("semua");
  const [jenis, setJenis] = React.useState("");
  const [edit, setEdit] = React.useState<Partial<CounselingService> | null>(null);

  React.useEffect(() => {
    const cid = sp.get("kasus");
    if (!cid) return;
    const c = db.cases.find((x) => x.id === cid);
    if (!c) return;
    const rec = db.service_recommendations.find((r) => r.case_id === cid && r.status === "disetujui");
    const st = db.students.find((s) => s.id === c.student_id);
    const rpl = db.rpl_documents.find((r) => r.case_id === cid);
    setEdit({ case_id: cid, recommendation_id: rec?.id ?? null, rpl_id: rpl?.id ?? null, student_ids: [c.student_id], kelas: c.kelas, sasaran: st?.nama ?? "", jenis_layanan: rec?.jenis_terpilih ?? "Konseling individual", topik: `Penanganan ${c.kategori.toLowerCase()}`, tujuan: rec?.tujuan ?? "", tanggal: todayStr(), status: "terlaksana" });
  }, [sp, db]);

  if (!user || !can(user, "services.manage")) return <Forbidden />;
  // Layanan yang terkait kasus rahasia milik konselor lain disembunyikan
  const all = db.counseling_services.filter((s) => !s.case_id || caseIds.has(s.case_id)).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const list = all.filter((s) => (tab === "semua" || s.status === tab) && (!jenis || s.jenis_layanan === jenis));
  const del = async (s: CounselingService) => { if (await confirm({ title: "Hapus catatan layanan?", message: "Entri jurnal otomatis terkait juga akan dihapus." })) run((r) => r.deleteService(s.id), "Layanan dihapus."); };

  return (
    <>
      <PageHeader title="Pelaksanaan Layanan" description="Dokumentasi kegiatan layanan yang terhubung dengan kasus, RPL, dan program. Layanan terlaksana otomatis masuk jurnal harian dan laporan." icon={HandHeart}
        actions={<Button onClick={() => setEdit({ tanggal: todayStr(), status: "direncanakan", jenis_layanan: "Bimbingan klasikal", student_ids: [] })}><Plus /> Catat layanan</Button>} />
      <Card><CardContent className="pt-4">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Tabs value={tab} onValueChange={setTab}><TabsList>
            <TabsTrigger value="semua">Semua ({all.length})</TabsTrigger>
            <TabsTrigger value="direncanakan">Direncanakan ({all.filter((s) => s.status === "direncanakan").length})</TabsTrigger>
            <TabsTrigger value="terlaksana">Terlaksana ({all.filter((s) => s.status === "terlaksana").length})</TabsTrigger>
            <TabsTrigger value="batal">Batal</TabsTrigger>
          </TabsList></Tabs>
          <Select className="sm:w-56" value={jenis} onChange={(e) => setJenis(e.target.value)}><option value="">Semua jenis layanan</option>{JENIS_LAYANAN.map((j) => <option key={j}>{j}</option>)}</Select>
        </div>
        {list.length === 0 ? <Empty text="Belum ada layanan." /> : (
          <Table><THead><TR><TH>Tanggal</TH><TH>Jenis layanan</TH><TH>Sasaran</TH><TH className="hidden md:table-cell">Topik</TH><TH className="hidden lg:table-cell">Keterkaitan</TH><TH>Status</TH><TH /></TR></THead>
            <TBody>{list.map((s) => (
              <TR key={s.id}>
                <TD className="whitespace-nowrap">{fmtTanggal(s.tanggal)}</TD>
                <TD>{s.jenis_layanan}</TD>
                <TD className="max-w-[12rem] truncate">{s.sasaran}</TD>
                <TD className="hidden max-w-[16rem] truncate md:table-cell">{s.topik}</TD>
                <TD className="hidden text-xs lg:table-cell">
                  {s.case_id && <Link className="mr-2 text-primary hover:underline" href={`/kasus/${s.case_id}`}>{db.cases.find((c) => c.id === s.case_id)?.nomor_kasus}</Link>}
                  {s.rpl_id && <Link className="mr-2 text-primary hover:underline" href={`/rpl/${s.rpl_id}`}>RPL</Link>}
                  {s.program_item_id && <span className="text-muted-foreground">Program</span>}
                </TD>
                <TD><Badge variant={s.status === "terlaksana" ? "accent" : s.status === "batal" ? "muted" : "warning"}>{s.status}</Badge></TD>
                <TD className="text-right"><div className="flex justify-end">
                  {s.status === "direncanakan" && <Button size="sm" variant="ghost" onClick={() => setEdit({ ...s, status: "terlaksana" })}><CheckCircle2 /> Catat hasil</Button>}
                  <Button size="icon" variant="ghost" onClick={() => setEdit(s)} aria-label="Edit"><Pencil /></Button>
                  <Button size="icon" variant="ghost" className="text-destructive" onClick={() => del(s)} aria-label="Hapus"><Trash2 /></Button>
                </div></TD>
              </TR>))}</TBody></Table>)}
      </CardContent></Card>
      {edit && <ServiceForm initial={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function ServiceForm({ initial, onClose }: { initial: Partial<CounselingService>; onClose: () => void }) {
  const { run, db } = useData();
  const { cases, students } = useScoped();
  const [f, setF] = React.useState(initial);
  const tx = (k: keyof CounselingService) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const kelasList = [...new Set(students.map((s) => s.kelas))].sort();
  const programs = [...db.annual_programs, ...db.semester_programs];
  const prog = programs.find((p) => p.id === f.program_id);
  const individual = f.jenis_layanan === "Konseling individual";
  const pilihKelas = (k: string) => {
    const ids = students.filter((s) => s.kelas === k).map((s) => s.id);
    setF({ ...f, kelas: k, student_ids: f.jenis_layanan === "Bimbingan klasikal" ? ids : (f.student_ids ?? []).filter((x) => ids.includes(x)), sasaran: f.jenis_layanan === "Bimbingan klasikal" ? `Seluruh siswa kelas ${k}` : f.sasaran });
  };
  const toggle = (id: string) => {
    const cur = f.student_ids ?? [];
    const next = individual ? [id] : cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    const nm = next.map((x) => students.find((s) => s.id === x)?.nama).filter(Boolean);
    setF({ ...f, student_ids: next, sasaran: individual ? nm[0] ?? "" : `${next.length} siswa` });
  };
  const save = () => { if (run((r) => r.saveService(f), f.status === "terlaksana" ? "Layanan disimpan dan masuk jurnal harian." : "Layanan direncanakan.")) onClose(); };
  const done = f.status === "terlaksana";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={initial.id ? "Perbarui layanan" : "Catat layanan"} description="Bedakan kegiatan yang masih direncanakan dengan yang benar-benar telah dilaksanakan." wide className="max-w-5xl">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Status" required><Select value={f.status} onChange={tx("status")}><option value="direncanakan">Direncanakan</option><option value="terlaksana">Terlaksana</option><option value="batal">Batal</option></Select></Field>
          <Field label={done ? "Tanggal pelaksanaan" : "Tanggal rencana"} required><Input type="date" value={f.tanggal ?? ""} onChange={tx("tanggal")} /></Field>
          <Field label="Waktu"><Input type="time" value={f.waktu ?? ""} onChange={tx("waktu")} /></Field>
          <Field label="Jenis layanan" required><Select value={f.jenis_layanan} onChange={(e) => setF({ ...f, jenis_layanan: e.target.value as JenisLayanan })}>{JENIS_LAYANAN.map((j) => <option key={j}>{j}</option>)}</Select></Field>
          <Field label="Kasus terkait"><Select value={f.case_id ?? ""} onChange={(e) => { const c = cases.find((x) => x.id === e.target.value); setF({ ...f, case_id: c?.id ?? null, kelas: c?.kelas ?? f.kelas, student_ids: c ? [c.student_id] : f.student_ids, recommendation_id: db.service_recommendations.find((r) => r.case_id === c?.id && r.status === "disetujui")?.id ?? null }); }}><option value="">— tidak ada —</option>{cases.map((c) => <option key={c.id} value={c.id}>{c.nomor_kasus} · {c.kategori}</option>)}</Select></Field>
          <Field label="RPL yang digunakan"><Select value={f.rpl_id ?? ""} onChange={(e) => setF({ ...f, rpl_id: e.target.value || null })}><option value="">— tidak ada —</option>{db.rpl_documents.map((r) => <option key={r.id} value={r.id}>{r.judul}</option>)}</Select></Field>
          <Field label="Program BK"><Select value={f.program_id ?? ""} onChange={(e) => setF({ ...f, program_id: e.target.value || null, program_item_id: null })}><option value="">— tidak ada —</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.judul}</option>)}</Select></Field>
          <Field label="Kegiatan program"><Select value={f.program_item_id ?? ""} disabled={!prog} onChange={(e) => { const it = prog?.items.find((i) => i.id === e.target.value); setF({ ...f, program_item_id: it?.id ?? null, topik: it?.topik ?? f.topik, tujuan: it?.tujuan ?? f.tujuan }); }}><option value="">— pilih —</option>{prog?.items.map((i) => <option key={i.id} value={i.id}>{i.topik} ({i.waktu})</option>)}</Select></Field>
          <Field label="Kelas"><Select value={f.kelas ?? ""} onChange={(e) => pilihKelas(e.target.value)}><option value="">— pilih —</option>{kelasList.map((k) => <option key={k}>{k}</option>)}</Select></Field>
          <Field label="Sasaran" required className="lg:col-span-3"><Input value={f.sasaran ?? ""} onChange={tx("sasaran")} /></Field>
          {f.kelas && f.jenis_layanan !== "Bimbingan klasikal" && (
            <div className="sm:col-span-2 lg:col-span-4"><p className="mb-1 text-sm font-medium">Siswa sasaran ({(f.student_ids ?? []).length})</p>
              <div className="grid max-h-32 grid-cols-2 gap-1 overflow-y-auto rounded-md border p-2 md:grid-cols-4">{students.filter((s) => s.kelas === f.kelas).map((s) => <label key={s.id} className="flex items-center gap-1.5 text-xs"><input type={individual ? "radio" : "checkbox"} checked={(f.student_ids ?? []).includes(s.id)} onChange={() => toggle(s.id)} />{s.nama}</label>)}</div></div>)}
          <Field label="Topik" required className="sm:col-span-2"><Input value={f.topik ?? ""} onChange={tx("topik")} /></Field>
          <Field label="Tujuan" className="sm:col-span-2"><Input value={f.tujuan ?? ""} onChange={tx("tujuan")} /></Field>
          {done && <>
            <Field label="Ringkasan pelaksanaan" required className="sm:col-span-2"><Textarea value={f.ringkasan ?? ""} onChange={tx("ringkasan")} /></Field>
            <Field label="Hasil layanan" required className="sm:col-span-2"><Textarea value={f.hasil ?? ""} onChange={tx("hasil")} /></Field>
            <Field label="Evaluasi proses" className="sm:col-span-2"><Textarea value={f.evaluasi_proses ?? ""} onChange={tx("evaluasi_proses")} /></Field>
            <Field label="Evaluasi hasil" className="sm:col-span-2"><Textarea value={f.evaluasi_hasil ?? ""} onChange={tx("evaluasi_hasil")} /></Field>
            <Field label="Kendala" className="sm:col-span-2"><Textarea value={f.kendala ?? ""} onChange={tx("kendala")} /></Field>
            <Field label="Tindak lanjut" className="sm:col-span-2"><Textarea value={f.tindak_lanjut ?? ""} onChange={tx("tindak_lanjut")} /></Field>
          </>}
        </div>
        {done && <p className="mt-3 text-xs text-muted-foreground">Isi ringkasan dan hasil sesuai yang benar-benar terjadi. Sistem tidak mengisi hasil layanan secara otomatis.</p>}
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={save}>Simpan</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
