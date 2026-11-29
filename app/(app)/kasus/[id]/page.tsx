"use client";
import * as React from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft, SearchCheck, Lightbulb, Pencil, FileText, ListPlus, FileBarChart, CalendarPlus, Trash2, Lock, Paperclip,
  HandHeart, LineChart, MessageSquarePlus, CircleDot,
} from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can, canEditCase } from "@/lib/auth/permissions";
import { PageHeader, Empty, Forbidden, SafetyAlert } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, Textarea } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { CaseForm } from "@/components/kasus/case-form";
import { RecommendationPanel } from "@/components/kasus/recommendation-panel";
import { AddToProgramDialog, EvaluationDialog, FollowUpDialog, RPLJenisDialog } from "@/components/kasus/dialogs";
import { detectSafety } from "@/lib/engine/analysis";
import { JENIS_RPL, STATUS_COLOR, STATUS_KASUS, URGENSI_COLOR } from "@/lib/constants";
import { cn, fmtBytes, fmtTanggal } from "@/lib/utils";
import { openFile } from "@/lib/files";
import type { StatusKasus } from "@/lib/data/types";

const NOTE_ICON: Record<string, string> = { catatan: "bg-slate-400", status: "bg-[var(--c1)]", analisis: "bg-violet-500", rekomendasi: "bg-[var(--c4)]", layanan: "bg-[var(--c3)]", evaluasi: "bg-[var(--c2)]", tindak_lanjut: "bg-sky-500", rujukan: "bg-rose-500" };

function Inner() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const { user, db, run, toast } = useData();
  const { cases } = useScoped();
  const confirm = useConfirm();
  const [tab, setTab] = React.useState(sp.get("baru") ? "rekomendasi" : "detail");
  const [editCase, setEditCase] = React.useState(false);
  const [editRec, setEditRec] = React.useState(false);
  const [dlg, setDlg] = React.useState<"" | "fu" | "prog" | "rpl" | "eval">("");
  const [note, setNote] = React.useState("");
  const logged = React.useRef(false);
  const c = cases.find((x) => x.id === id);

  React.useEffect(() => { if (c && !logged.current) { logged.current = true; run((r) => r.logView(c.id)); } }, [c, run]);

  if (!user || !can(user, "cases.view")) return <Forbidden />;
  if (!c) return <Empty text="Kasus tidak ditemukan atau Anda tidak berwenang membukanya." />;
  const editable = canEditCase(user, c);
  const st = db.students.find((s) => s.id === c.student_id);
  const recs = db.service_recommendations.filter((r) => r.case_id === c.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const rec = recs[0];
  const approved = recs.find((r) => r.status === "disetujui");
  const notes = db.case_notes.filter((n) => n.case_id === c.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const services = db.counseling_services.filter((s) => s.case_id === c.id).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const evals = db.evaluations.filter((e) => e.case_id === c.id).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const fus = db.follow_ups.filter((f) => f.case_id === c.id).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const rpls = db.rpl_documents.filter((r) => r.case_id === c.id);
  const counselor = db.profiles.find((p) => p.id === c.counselor_id);
  const safety = detectSafety(c);

  const analyze = () => { const r = run((x) => x.analyzeCase(c.id), "Draf analisis & rekomendasi dibuat. Silakan tinjau."); if (r) { setTab("rekomendasi"); setEditRec(false); } };
  const makeRPL = (j: (typeof JENIS_RPL)[number]["value"]) => { setDlg(""); const d = run((x) => x.createRPLFromRecommendation(approved!.id, j), "RPL dibuat."); if (d) router.push(`/rpl/${d.id}`); };
  const needApproved = (fn: () => void) => () => (approved ? fn() : toast("Setujui rekomendasi terlebih dahulu.", "warning"));
  const del = async () => { if (await confirm({ title: "Hapus kasus?", message: <>Kasus <b>{c.nomor_kasus}</b> beserta timeline, rekomendasi, evaluasi, dan tindak lanjut akan dihapus permanen.</> })) { if (run((r) => r.deleteCase(c.id), "Kasus dihapus.") !== undefined) router.push("/kasus"); } };

  return (
    <>
      <Link href="/kasus" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"><ArrowLeft className="h-4 w-4" /> Catatan kasus</Link>
      <PageHeader title={`${c.nomor_kasus}`} description={`${st?.nama ?? "-"} · ${c.kelas} · ${c.bidang} — ${c.kategori}`} icon={c.rahasia ? Lock : CircleDot}
        actions={editable && <>
          <Button variant="outline" onClick={() => setEditCase(true)}><Pencil /> Edit kasus</Button>
          <Button variant="ghost" className="text-destructive" onClick={del} aria-label="Hapus kasus"><Trash2 /></Button>
        </>} />
      {(c.indikasi_keselamatan || safety.terindikasi) && <div className="mb-4"><SafetyAlert reasons={safety.alasan} /></div>}

      {editable && (
        <Card className="mb-4"><CardContent className="flex flex-wrap gap-2 pt-4">
          <Button onClick={analyze} variant="outline"><SearchCheck /> Analisis Kasus</Button>
          <Button onClick={analyze}><Lightbulb /> Buat Rekomendasi Layanan</Button>
          <Button variant="outline" disabled={!rec} onClick={() => { setTab("rekomendasi"); setEditRec(true); }}><Pencil /> Edit Rekomendasi</Button>
          <Button variant="outline" onClick={needApproved(() => setDlg("rpl"))}><FileText /> Buat RPL</Button>
          <Button variant="outline" onClick={needApproved(() => setDlg("prog"))}><ListPlus /> Tambahkan ke Program BK</Button>
          <Button variant="outline" asChild><Link href={`/laporan?jenis=kasus_individual&siswa=${c.student_id}`}><FileBarChart /> Buat Laporan</Link></Button>
          <Button variant="outline" onClick={() => setDlg("fu")}><CalendarPlus /> Jadwalkan Tindak Lanjut</Button>
          <Button variant="outline" asChild><Link href={`/layanan?kasus=${c.id}`}><HandHeart /> Catat Pelaksanaan</Link></Button>
          <Button variant="outline" onClick={() => setDlg("eval")}><LineChart /> Evaluasi</Button>
        </CardContent></Card>
      )}
      {!editable && <p className="mb-4 rounded-md bg-muted p-3 text-sm">Anda dapat melihat kasus ini, tetapi hanya konselor penanggung jawab yang dapat mengubahnya.</p>}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="detail">Detail</TabsTrigger>
            <TabsTrigger value="rekomendasi">Analisis & Rekomendasi {rec?.status === "draf" && <span className="h-2 w-2 rounded-full bg-amber-500" />}</TabsTrigger>
            <TabsTrigger value="layanan">Layanan ({services.length})</TabsTrigger>
            <TabsTrigger value="evaluasi">Monitoring ({evals.length + fus.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="detail">
            <Card><CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
              {[["Tanggal kejadian", fmtTanggal(c.tanggal_kejadian)], ["Sumber informasi", c.sumber_informasi], ["Lokasi kejadian", c.lokasi], ["Konselor penanggung jawab", counselor?.nama ?? "-"]].map(([k, v]) => <div key={k}><p className="text-xs text-muted-foreground">{k}</p><p className="text-sm font-medium">{v || "-"}</p></div>)}
              {[["Deskripsi kasus", c.deskripsi], ["Hasil observasi", c.hasil_observasi], ["Hasil wawancara", c.hasil_wawancara], ["Faktor pendukung teridentifikasi", c.faktor_pendukung], ["Tindakan awal", c.tindakan_awal], ["Rencana tindak lanjut", c.rencana_tindak_lanjut]].map(([k, v]) => <div key={k} className="sm:col-span-2"><p className="text-xs text-muted-foreground">{k}</p><p className="whitespace-pre-wrap text-sm">{v || <span className="text-muted-foreground">(belum dicatat)</span>}</p></div>)}
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">Lampiran</p>
                {c.lampiran.length === 0 ? <p className="text-sm text-muted-foreground">Tidak ada.</p> : c.lampiran.map((l) => <button key={l.id} className="flex items-center gap-2 text-sm text-primary hover:underline" onClick={() => openFile(l.path, l.nama).then(() => run((r) => r.audit("view", "documents", l.id, `Membuka lampiran kasus ${c.nomor_kasus}`))).catch((e) => toast(e.message, "error"))}><Paperclip className="h-3.5 w-3.5" />{l.nama} <span className="text-xs text-muted-foreground">{fmtBytes(l.ukuran)}</span></button>)}
              </div>
            </CardContent></Card>
          </TabsContent>
          <TabsContent value="rekomendasi">
            <Card><CardContent className="pt-5">
              {!rec ? <Empty text="Belum ada draf analisis. Klik “Analisis Kasus” untuk menyusun draf dari data kasus ini.">{editable && <Button onClick={analyze}><SearchCheck /> Analisis Kasus</Button>}</Empty> :
                <RecommendationPanel rec={rec} editing={editRec} onEditDone={() => setEditRec(false)} />}
              {recs.length > 1 && <p className="mt-3 text-xs text-muted-foreground">Riwayat: {recs.slice(1).map((r) => `${fmtTanggal(r.created_at)} (${r.status})`).join(", ")}</p>}
              {rpls.length > 0 && <div className="mt-3 text-sm"><p className="font-medium">RPL terkait:</p>{rpls.map((r) => <Link key={r.id} href={`/rpl/${r.id}`} className="block text-primary hover:underline">{r.judul}</Link>)}</div>}
            </CardContent></Card>
          </TabsContent>
          <TabsContent value="layanan">
            <Card><CardContent className="pt-5">{services.length === 0 ? <Empty text="Belum ada layanan untuk kasus ini." /> : <ul className="divide-y">{services.map((s) => (
              <li key={s.id} className="py-2 text-sm"><div className="flex flex-wrap items-center gap-2"><span className="font-medium">{fmtTanggal(s.tanggal)}</span><span>{s.jenis_layanan}</span><Badge variant={s.status === "terlaksana" ? "accent" : s.status === "batal" ? "muted" : "warning"}>{s.status}</Badge>{s.rpl_id && <Link className="text-xs text-primary hover:underline" href={`/rpl/${s.rpl_id}`}>RPL</Link>}</div>
                {s.hasil && <p className="text-muted-foreground">Hasil: {s.hasil}</p>}</li>))}</ul>}</CardContent></Card>
          </TabsContent>
          <TabsContent value="evaluasi">
            <Card><CardHeader><CardTitle className="text-base">Evaluasi</CardTitle></CardHeader><CardContent>{evals.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada evaluasi.</p> : <ul className="divide-y">{evals.map((e) => <li key={e.id} className="py-2 text-sm"><span className="font-medium">{fmtTanggal(e.tanggal)}</span> <Badge variant={e.ketercapaian === "tercapai" ? "accent" : "warning"}>{e.ketercapaian}</Badge><p>{e.catatan_perkembangan}</p><p className="text-xs text-muted-foreground">{e.indikator.map((i) => `${i.nama}: ${i.nilai}/5`).join(" · ")}</p></li>)}</ul>}</CardContent></Card>
            <Card className="mt-3"><CardHeader><CardTitle className="text-base">Tindak lanjut</CardTitle></CardHeader><CardContent>{fus.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada.</p> : <ul className="divide-y">{fus.map((f) => <li key={f.id} className="flex items-center gap-2 py-2 text-sm"><span className="w-32 shrink-0">{fmtTanggal(f.tanggal)}</span><span className="flex-1">{f.jenis}{f.hasil && ` — ${f.hasil}`}</span><Badge variant={f.status === "selesai" ? "accent" : f.status === "batal" ? "muted" : "warning"}>{f.status}</Badge>{editable && f.status === "terjadwal" && <Button size="sm" variant="ghost" onClick={() => run((r) => r.scheduleFollowUp({ ...f, status: "selesai" }), "Tindak lanjut ditandai selesai.")}>Selesai</Button>}</li>)}</ul>}</CardContent></Card>
          </TabsContent>
        </Tabs>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Status kasus</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2"><span className={cn("rounded-full px-2 py-0.5 text-xs", STATUS_COLOR[c.status])}>{c.status}</span><span className={cn("rounded-full px-2 py-0.5 text-xs", URGENSI_COLOR[c.urgensi])}>Urgensi {c.urgensi}</span>{c.rahasia && <Badge variant="muted"><Lock className="h-3 w-3" /> Rahasia</Badge>}</div>
              {editable && <Select value={c.status} onChange={(e) => run((r) => r.setCaseStatus(c.id, e.target.value as StatusKasus), "Status diperbarui.")} aria-label="Ubah status">{STATUS_KASUS.map((s) => <option key={s}>{s}</option>)}</Select>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Timeline perkembangan</CardTitle></CardHeader>
            <CardContent>
              {editable && <div className="mb-3 space-y-2"><Textarea rows={2} placeholder="Tambah catatan perkembangan…" value={note} onChange={(e) => setNote(e.target.value)} /><Button size="sm" className="w-full" disabled={!note.trim()} onClick={() => { if (run((r) => r.addCaseNote(c.id, note), "Catatan ditambahkan.") !== undefined) setNote(""); }}><MessageSquarePlus /> Tambah catatan</Button></div>}
              <ol className="relative space-y-3 border-l pl-4">
                {notes.map((n) => (
                  <li key={n.id} className="relative">
                    <span className={cn("absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-card", NOTE_ICON[n.jenis] ?? "bg-slate-400")} />
                    <p className="text-xs text-muted-foreground">{fmtTanggal(n.tanggal)} · {n.jenis.replace("_", " ")}</p>
                    <p className="text-sm">{n.isi}</p>
                  </li>))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>

      {editCase && (
        <Dialog open onOpenChange={(o) => !o && setEditCase(false)}>
          <DialogContent title={`Edit kasus ${c.nomor_kasus}`} wide className="max-w-5xl"><CaseForm initial={c} onSaved={() => setEditCase(false)} onCancel={() => setEditCase(false)} /></DialogContent>
        </Dialog>
      )}
      {dlg === "fu" && <FollowUpDialog initial={{ case_id: c.id, student_id: c.student_id, deskripsi: c.rencana_tindak_lanjut }} onClose={() => setDlg("")} />}
      {dlg === "prog" && approved && <AddToProgramDialog recId={approved.id} onClose={() => setDlg("")} />}
      {dlg === "rpl" && approved && <RPLJenisDialog defaultJenis={JENIS_RPL.find((j) => j.layanan === approved.jenis_terpilih)?.value ?? "konseling_individual"} onPick={makeRPL} onClose={() => setDlg("")} />}
      {dlg === "eval" && <EvaluationDialog initial={{ case_id: c.id, student_id: c.student_id }} onClose={() => setDlg("")} />}
    </>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
