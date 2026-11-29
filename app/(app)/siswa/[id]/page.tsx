"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { UserRound, Plus, ArrowLeft, FileBarChart } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { STATUS_COLOR } from "@/lib/constants";
import { cn, fmtTanggal } from "@/lib/utils";
import { ProgressLine } from "@/components/charts";

export default function StudentProfile() {
  const { id } = useParams<{ id: string }>();
  const { user, db } = useData();
  const { students, cases: visible } = useScoped();
  const s = students.find((x) => x.id === id);
  if (!user || !can(user, "cases.view")) return <Forbidden />;
  if (!s) return <Empty text="Siswa tidak ditemukan." />;
  const cases = visible.filter((c) => c.student_id === id).sort((a, b) => b.tanggal_kejadian.localeCompare(a.tanggal_kejadian));
  const caseIds = new Set(cases.map((c) => c.id));
  const services = db.counseling_services.filter((x) => x.student_ids.includes(id) && (!x.case_id || caseIds.has(x.case_id))).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const evals = db.evaluations.filter((e) => e.student_id === id && (!e.case_id || caseIds.has(e.case_id))).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const fus = db.follow_ups.filter((f) => f.student_id === id && (!f.case_id || caseIds.has(f.case_id))).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const series = [...new Set(evals.flatMap((e) => e.indikator.map((i) => i.nama)))];
  const chart = evals.map((e) => ({ tanggal: fmtTanggal(e.tanggal).split(" ").slice(0, 2).join(" "), ...Object.fromEntries(e.indikator.map((i) => [i.nama, i.nilai])) }));

  return (
    <>
      <Link href="/siswa" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"><ArrowLeft className="h-4 w-4" /> Data siswa</Link>
      <PageHeader title={s.nama} description={`NIS ${s.nis} · Kelas ${s.kelas} · ${s.jenis_kelamin === "L" ? "Laki-laki" : "Perempuan"}`} icon={UserRound}
        actions={<>
          <Button variant="outline" asChild><Link href={`/laporan?jenis=kasus_individual&siswa=${s.id}`}><FileBarChart /> Laporan individual</Link></Button>
          {can(user, "cases.manage") && <Button asChild><Link href={`/kasus/baru?siswa=${s.id}`}><Plus /> Catat kasus</Link></Button>}
        </>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Profil</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {[["NISN", s.nisn || "-"], ["Tahun ajaran", s.tahun_ajaran], ["Wali kelas", s.wali_kelas], ["Tanggal lahir", fmtTanggal(s.tanggal_lahir)], ["Cita-cita", s.cita_cita || "-"], ["Minat/bakat", s.minat || "-"]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b pb-1.5 last:border-0"><span className="text-muted-foreground">{k}</span><span className="text-right font-medium">{v}</span></div>
            ))}
            {s.catatan_pendukung && <div className="rounded-md bg-secondary/50 p-2 text-xs"><p className="font-semibold">Informasi pendukung (rahasia)</p><p>{s.catatan_pendukung}</p></div>}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Grafik perkembangan indikator</CardTitle></CardHeader>
          <CardContent>{chart.length ? <ProgressLine data={chart} series={series} /> : <Empty text="Belum ada evaluasi berindikator." />}
            <p className="mt-1 text-xs text-muted-foreground">Skala 1–5 berdasarkan indikator yang ditetapkan guru BK; bukan label kepribadian.</p></CardContent>
        </Card>
      </div>
      <Tabs defaultValue="kasus" className="mt-4">
        <TabsList><TabsTrigger value="kasus">Riwayat kasus ({cases.length})</TabsTrigger><TabsTrigger value="layanan">Riwayat layanan ({services.length})</TabsTrigger><TabsTrigger value="evaluasi">Hasil evaluasi ({evals.length})</TabsTrigger><TabsTrigger value="tl">Tindak lanjut ({fus.length})</TabsTrigger></TabsList>
        <TabsContent value="kasus"><Card><CardContent className="pt-4">{cases.length === 0 ? <Empty text="Belum ada kasus." /> : <Table><THead><TR><TH>No. kasus</TH><TH>Tanggal</TH><TH>Kategori</TH><TH>Status</TH></TR></THead><TBody>{cases.map((c) => <TR key={c.id}><TD><Link className="text-primary hover:underline" href={`/kasus/${c.id}`}>{c.nomor_kasus}</Link></TD><TD>{fmtTanggal(c.tanggal_kejadian)}</TD><TD>{c.bidang} · {c.kategori}</TD><TD><span className={cn("rounded-full px-2 py-0.5 text-xs", STATUS_COLOR[c.status])}>{c.status}</span></TD></TR>)}</TBody></Table>}</CardContent></Card></TabsContent>
        <TabsContent value="layanan"><Card><CardContent className="pt-4">{services.length === 0 ? <Empty text="Belum ada layanan." /> : <Table><THead><TR><TH>Tanggal</TH><TH>Jenis</TH><TH>Topik</TH><TH>Status</TH></TR></THead><TBody>{services.map((x) => <TR key={x.id}><TD>{fmtTanggal(x.tanggal)}</TD><TD>{x.jenis_layanan}</TD><TD>{x.topik}</TD><TD><Badge variant={x.status === "terlaksana" ? "accent" : x.status === "batal" ? "muted" : "warning"}>{x.status}</Badge></TD></TR>)}</TBody></Table>}</CardContent></Card></TabsContent>
        <TabsContent value="evaluasi"><Card><CardContent className="pt-4">{evals.length === 0 ? <Empty text="Belum ada evaluasi." /> : <ul className="divide-y">{[...evals].reverse().map((e) => <li key={e.id} className="py-2 text-sm"><div className="flex items-center gap-2"><span className="font-medium">{fmtTanggal(e.tanggal)}</span><Badge variant={e.ketercapaian === "tercapai" ? "accent" : e.ketercapaian === "sebagian" ? "warning" : "muted"}>Tujuan {e.ketercapaian}</Badge></div><p>{e.catatan_perkembangan}</p>{e.umpan_balik_siswa && <p className="text-xs text-muted-foreground">Umpan balik siswa: {e.umpan_balik_siswa}</p>}</li>)}</ul>}</CardContent></Card></TabsContent>
        <TabsContent value="tl"><Card><CardContent className="pt-4">{fus.length === 0 ? <Empty text="Belum ada tindak lanjut." /> : <ul className="divide-y">{fus.map((f) => <li key={f.id} className="flex items-center gap-2 py-2 text-sm"><span className="w-36 shrink-0">{fmtTanggal(f.tanggal)}</span><span className="flex-1">{f.jenis} — {f.deskripsi}</span><Badge variant={f.status === "selesai" ? "accent" : "warning"}>{f.status}</Badge></li>)}</ul>}</CardContent></Card></TabsContent>
      </Tabs>
    </>
  );
}
