"use client";
import * as React from "react";
import Link from "next/link";
import { LineChart as LineIcon, Plus, CalendarPlus, Pencil, Trash2 } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { Evaluation, FollowUp } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden, Stat } from "@/components/ui/misc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirm } from "@/components/ui/confirm";
import { EvaluationDialog, FollowUpDialog } from "@/components/kasus/dialogs";
import { ProgressLine } from "@/components/charts";
import { STATUS_COLOR } from "@/lib/constants";
import { cn, fmtTanggal, todayStr } from "@/lib/utils";
import { CheckCircle2, Clock, Target, ListChecks } from "lucide-react";

export default function MonevPage() {
  const { user, db, run } = useData();
  const { cases, followUps } = useScoped();
  const confirm = useConfirm();
  const [caseId, setCaseId] = React.useState("");
  const [evalDlg, setEvalDlg] = React.useState<Partial<Evaluation> | null>(null);
  const [fuDlg, setFuDlg] = React.useState<Partial<FollowUp> | null>(null);
  if (!user || !can(user, "monev.manage")) return <Forbidden />;
  const ids = new Set(cases.map((c) => c.id));
  const evals = db.evaluations.filter((e) => !e.case_id || ids.has(e.case_id));
  const aktif = cases.filter((c) => !["Selesai"].includes(c.status));
  const nama = (id: string) => db.students.find((s) => s.id === id)?.nama ?? "-";
  const sel = cases.find((c) => c.id === caseId) ?? aktif.find((c) => evals.some((e) => e.case_id === c.id));
  const selEvals = evals.filter((e) => e.case_id === sel?.id).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const series = [...new Set(selEvals.flatMap((e) => e.indikator.map((i) => i.nama)))];
  const chart = selEvals.map((e) => ({ tanggal: fmtTanggal(e.tanggal).split(" ").slice(0, 2).join(" "), ...Object.fromEntries(e.indikator.map((i) => [i.nama, i.nilai])) }));
  const last = (cid: string) => evals.filter((e) => e.case_id === cid).sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0];
  const fuList = followUps.slice().sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const today = todayStr();

  return (
    <>
      <PageHeader title="Monitoring dan Evaluasi" description="Pantau perkembangan siswa setelah layanan berdasarkan indikator yang ditetapkan guru BK" icon={LineIcon}
        actions={<><Button variant="outline" onClick={() => setFuDlg({})}><CalendarPlus /> Jadwalkan tindak lanjut</Button><Button onClick={() => setEvalDlg({})}><Plus /> Catat evaluasi</Button></>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Kasus dipantau" value={aktif.length} icon={ListChecks} tone="sky" />
        <Stat label="Evaluasi tercatat" value={evals.length} icon={Target} tone="navy" />
        <Stat label="Tujuan tercapai" value={evals.filter((e) => e.ketercapaian === "tercapai").length} icon={CheckCircle2} tone="emerald" />
        <Stat label="Tindak lanjut terjadwal" value={fuList.filter((f) => f.status === "terjadwal").length} icon={Clock} tone="amber" hint={`Terlewat: ${fuList.filter((f) => f.status === "terjadwal" && f.tanggal < today).length}`} />
      </div>
      <Card className="mb-4">
        <CardHeader className="gap-2 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle>Grafik perkembangan</CardTitle><CardDescription>Indikator skala 1–5 ditetapkan guru; bukan skor kepribadian dan tidak dipakai untuk menentukan hukuman.</CardDescription></div>
          <Select className="sm:w-80" value={sel?.id ?? ""} onChange={(e) => setCaseId(e.target.value)}><option value="">— pilih kasus —</option>{cases.map((c) => <option key={c.id} value={c.id}>{c.nomor_kasus} · {nama(c.student_id)}</option>)}</Select></CardHeader>
        <CardContent>{sel && chart.length ? <ProgressLine data={chart} series={series} /> : <Empty text="Belum ada evaluasi berindikator untuk kasus ini." />}</CardContent>
      </Card>
      <Tabs defaultValue="kasus">
        <TabsList><TabsTrigger value="kasus">Status penyelesaian kasus</TabsTrigger><TabsTrigger value="evaluasi">Riwayat evaluasi</TabsTrigger><TabsTrigger value="tl">Jadwal tindak lanjut</TabsTrigger></TabsList>
        <TabsContent value="kasus"><Card><CardContent className="pt-4">{aktif.length === 0 ? <Empty text="Tidak ada kasus aktif." /> : <Table><THead><TR><TH>Kasus</TH><TH>Siswa</TH><TH>Status</TH><TH>Evaluasi terakhir</TH><TH>Ketercapaian</TH><TH /></TR></THead><TBody>{aktif.map((c) => { const e = last(c.id); return (
          <TR key={c.id}><TD><Link className="text-primary hover:underline" href={`/kasus/${c.id}`}>{c.nomor_kasus}</Link></TD><TD>{nama(c.student_id)}</TD><TD><span className={cn("rounded-full px-2 py-0.5 text-xs", STATUS_COLOR[c.status])}>{c.status}</span></TD><TD>{e ? fmtTanggal(e.tanggal) : "-"}</TD><TD>{e ? <Badge variant={e.ketercapaian === "tercapai" ? "accent" : e.ketercapaian === "sebagian" ? "warning" : "muted"}>{e.ketercapaian}</Badge> : "-"}</TD>
            <TD className="text-right"><Button size="sm" variant="ghost" onClick={() => setEvalDlg({ case_id: c.id, student_id: c.student_id })}><Plus /> Evaluasi</Button></TD></TR>); })}</TBody></Table>}</CardContent></Card></TabsContent>
        <TabsContent value="evaluasi"><Card><CardContent className="pt-4">{evals.length === 0 ? <Empty text="Belum ada evaluasi." /> : <Table><THead><TR><TH>Tanggal</TH><TH>Siswa</TH><TH>Catatan perkembangan</TH><TH>Umpan balik siswa</TH><TH>Ketercapaian</TH><TH /></TR></THead><TBody>{evals.slice().sort((a, b) => b.tanggal.localeCompare(a.tanggal)).map((e) => (
          <TR key={e.id}><TD className="whitespace-nowrap">{fmtTanggal(e.tanggal)}</TD><TD>{nama(e.student_id)}</TD><TD className="text-xs">{e.catatan_perkembangan}</TD><TD className="text-xs">{e.umpan_balik_siswa}</TD><TD><Badge variant={e.ketercapaian === "tercapai" ? "accent" : e.ketercapaian === "sebagian" ? "warning" : "muted"}>{e.ketercapaian}</Badge></TD>
            <TD><div className="flex"><Button size="icon" variant="ghost" onClick={() => setEvalDlg(e)} aria-label="Edit"><Pencil /></Button><Button size="icon" variant="ghost" className="text-destructive" aria-label="Hapus" onClick={async () => (await confirm({ title: "Hapus evaluasi?", message: "Data evaluasi akan dihapus." })) && run((r) => r.deleteEvaluation(e.id), "Dihapus.")}><Trash2 /></Button></div></TD></TR>))}</TBody></Table>}</CardContent></Card></TabsContent>
        <TabsContent value="tl"><Card><CardContent className="pt-4">{fuList.length === 0 ? <Empty text="Belum ada tindak lanjut." /> : <Table><THead><TR><TH>Tanggal</TH><TH>Jenis</TH><TH>Siswa</TH><TH>Penanggung jawab</TH><TH>Status</TH><TH /></TR></THead><TBody>{fuList.map((f) => (
          <TR key={f.id}><TD className="whitespace-nowrap">{fmtTanggal(f.tanggal)} {f.tanggal < today && f.status === "terjadwal" && <Badge variant="destructive">terlewat</Badge>}</TD><TD>{f.jenis}</TD><TD>{f.student_id ? nama(f.student_id) : "-"}</TD><TD className="text-xs">{f.penanggung_jawab}</TD><TD><Badge variant={f.status === "selesai" ? "accent" : f.status === "batal" ? "muted" : "warning"}>{f.status}</Badge></TD>
            <TD><div className="flex"><Button size="icon" variant="ghost" onClick={() => setFuDlg(f)} aria-label="Edit"><Pencil /></Button><Button size="icon" variant="ghost" className="text-destructive" aria-label="Hapus" onClick={async () => (await confirm({ title: "Hapus tindak lanjut?", message: f.jenis })) && run((r) => r.deleteFollowUp(f.id), "Dihapus.")}><Trash2 /></Button></div></TD></TR>))}</TBody></Table>}</CardContent></Card></TabsContent>
      </Tabs>
      {evalDlg && <EvaluationDialog initial={evalDlg} cases={evalDlg.case_id || evalDlg.id ? undefined : cases} onClose={() => setEvalDlg(null)} />}
      {fuDlg && <FollowUpDialogWithCase initial={fuDlg} onClose={() => setFuDlg(null)} />}
    </>
  );
}

function FollowUpDialogWithCase({ initial, onClose }: { initial: Partial<FollowUp>; onClose: () => void }) {
  const { db } = useData();
  const { cases } = useScoped();
  const [cid, setCid] = React.useState(initial.case_id ?? "");
  if (initial.id || cid) { const c = cases.find((x) => x.id === cid); return <FollowUpDialog initial={{ ...initial, case_id: initial.case_id ?? cid, student_id: initial.student_id ?? c?.student_id }} onClose={onClose} />; }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-lg border bg-card p-4" onClick={(e) => e.stopPropagation()}>
        <p className="mb-2 font-semibold">Pilih kasus</p>
        <Select value={cid} onChange={(e) => setCid(e.target.value)}><option value="">— pilih kasus —</option>{cases.map((c) => <option key={c.id} value={c.id}>{c.nomor_kasus} · {db.students.find((s) => s.id === c.student_id)?.nama}</option>)}</Select>
        <div className="mt-3 flex justify-end"><Button variant="outline" onClick={onClose}>Batal</Button></div>
      </div>
    </div>
  );
}
