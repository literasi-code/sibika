"use client";
import * as React from "react";
import Link from "next/link";
import { Users, FileWarning, Activity, CheckCircle2, HandHeart, CalendarClock, AlertTriangle, FileText, LayoutDashboard, Plus } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, Stat, Empty } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MonthlyBar, BidangBar, KelasStacked } from "@/components/charts";
import { BIDANG, BULAN, STATUS_COLOR, URGENSI_COLOR } from "@/lib/constants";
import { addDays, countBy, fmtTanggal, rentangTahunAjaran, todayStr, cn } from "@/lib/utils";
import { buildAgenda, AGENDA_COLOR } from "@/lib/agenda";
import { MiniCalendar } from "@/components/mini-calendar";

export default function Dashboard() {
  const { db, user, school } = useData();
  const { students, cases: myCases, followUps } = useScoped();
  if (!user) return null;
  const detail = can(user, "dashboard.detail");
  // Statistik agregat dihitung dari seluruh data sekolah (tanpa identitas); daftar rinci hanya untuk guru BK.
  const all = db.cases;
  const today = todayStr();
  const ym = today.slice(0, 7);
  const open = (s: string) => !["Selesai", "Dirujuk"].includes(s);
  const perhatian = new Set(all.filter((c) => open(c.status) && (c.indikasi_keselamatan || c.urgensi === "tinggi" || c.urgensi === "darurat")).map((c) => c.student_id));
  const byStudentOpen = countBy(all.filter((c) => open(c.status)), (c) => c.student_id);
  Object.entries(byStudentOpen).forEach(([id, n]) => n >= 2 && perhatian.add(id));

  const { mulai } = rentangTahunAjaran(school.tahun_ajaran_aktif);
  const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(Number(mulai.slice(0, 4)), 6 + i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; });
  const monthly = months.map((m) => ({ bulan: BULAN[Number(m.slice(5)) - 1]!.slice(0, 3), jumlah: all.filter((c) => c.tanggal_kejadian.startsWith(m)).length }));
  const bidang = BIDANG.map((b) => ({ bidang: b, jumlah: all.filter((c) => c.bidang === b).length }));
  const kelasList = [...new Set([...db.students.map((s) => s.kelas), ...all.map((c) => c.kelas)])].sort();
  const kelas = kelasList.map((k) => ({ kelas: k, ...Object.fromEntries(BIDANG.map((b) => [b, all.filter((c) => c.kelas === k && c.bidang === b).length])) }));

  const agenda = buildAgenda(db, user);
  const upcomingFU = followUps.filter((f) => f.status === "terjadwal" && f.tanggal >= addDays(today, -7)).sort((a, b) => a.tanggal.localeCompare(b.tanggal)).slice(0, 6);
  const recent = [...myCases].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);
  const nama = (id: string) => db.students.find((s) => s.id === id)?.nama ?? "-";

  return (
    <>
      <PageHeader title={`Selamat datang, ${user.nama.split(",")[0]}`} description={`${school.nama} · Tahun ajaran ${school.tahun_ajaran_aktif} semester ${school.semester_aktif}`} icon={LayoutDashboard}
        actions={can(user, "cases.manage") ? <Button asChild><Link href="/kasus/baru"><Plus /> Catat kasus</Link></Button> : undefined} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Jumlah siswa" value={(can(user, "students.view") ? students : db.students).length} icon={Users} tone="navy" hint={user.role === "wali_kelas" ? `Kelas ${user.kelas_binaan}` : "Siswa aktif"} />
        <Stat label="Kasus bulan ini" value={all.filter((c) => c.tanggal_kejadian.startsWith(ym)).length} icon={FileWarning} tone="sky" hint={`${BULAN[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`} />
        <Stat label="Kasus dalam penanganan" value={all.filter((c) => ["Dalam asesmen", "Dalam penanganan", "Monitoring"].includes(c.status)).length} icon={Activity} tone="amber" hint="Asesmen, penanganan, monitoring" />
        <Stat label="Kasus selesai" value={all.filter((c) => c.status === "Selesai").length} icon={CheckCircle2} tone="emerald" hint={`Dirujuk: ${all.filter((c) => c.status === "Dirujuk").length}`} />
        <Stat label="Layanan dilaksanakan" value={db.counseling_services.filter((s) => s.status === "terlaksana").length} icon={HandHeart} tone="emerald" hint={`Direncanakan: ${db.counseling_services.filter((s) => s.status === "direncanakan").length}`} />
        <Stat label="Tindak lanjut terjadwal" value={db.follow_ups.filter((f) => f.status === "terjadwal").length} icon={CalendarClock} tone="violet" hint={`Selesai: ${db.follow_ups.filter((f) => f.status === "selesai").length}`} />
        <Stat label="Siswa perlu perhatian" value={perhatian.size} icon={AlertTriangle} tone="rose" hint="Urgensi tinggi/berulang/keselamatan" />
        <Stat label="RPL dibuat" value={db.rpl_documents.length} icon={FileText} tone="navy" hint={`Final: ${db.rpl_documents.filter((r) => r.status === "final").length}`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Kasus per bulan</CardTitle><CardDescription>Tahun ajaran {school.tahun_ajaran_aktif}</CardDescription></CardHeader><CardContent><MonthlyBar data={monthly} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Permasalahan per bidang BK</CardTitle><CardDescription>Seluruh kasus tercatat</CardDescription></CardHeader><CardContent><BidangBar data={bidang} /></CardContent></Card>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Kebutuhan layanan per kelas</CardTitle><CardDescription>Jumlah kasus per kelas menurut bidang</CardDescription></CardHeader><CardContent><KelasStacked data={kelas} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Kalender kegiatan BK</CardTitle></CardHeader><CardContent><MiniCalendar items={agenda} /></CardContent></Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Kasus terbaru</CardTitle>{detail && <Link href="/kasus" className="text-sm text-primary hover:underline">Lihat semua</Link>}</CardHeader>
          <CardContent>
            {!detail ? <p className="text-sm text-muted-foreground">Rincian kasus bersifat rahasia dan hanya dapat dilihat guru BK. Statistik di atas merupakan data agregat.</p> :
              recent.length === 0 ? <Empty text="Belum ada kasus." /> :
              <ul className="divide-y">{recent.map((c) => (
                <li key={c.id}><Link href={`/kasus/${c.id}`} className="flex items-center gap-3 py-2.5 hover:bg-muted/40">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{nama(c.student_id)} <span className="text-muted-foreground">· {c.kelas}</span></p><p className="truncate text-xs text-muted-foreground">{c.nomor_kasus} · {c.kategori} · {fmtTanggal(c.tanggal_kejadian)}</p></div>
                  {c.indikasi_keselamatan && <AlertTriangle className="h-4 w-4 text-rose-600" aria-label="Indikasi keselamatan" />}
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px]", URGENSI_COLOR[c.urgensi])}>{c.urgensi}</span>
                  <span className={cn("hidden rounded-full px-2 py-0.5 text-[11px] sm:inline", STATUS_COLOR[c.status])}>{c.status}</span>
                </Link></li>))}</ul>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Agenda tindak lanjut terdekat</CardTitle></CardHeader>
          <CardContent>
            {upcomingFU.length === 0 ? <Empty text="Tidak ada tindak lanjut terjadwal." /> :
              <ul className="divide-y">{upcomingFU.map((f) => (
                <li key={f.id} className="flex items-center gap-3 py-2.5">
                  <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", AGENDA_COLOR.tindak_lanjut)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{f.jenis}{detail && f.student_id ? ` — ${nama(f.student_id)}` : ""}</p>
                    <p className="truncate text-xs text-muted-foreground">{fmtTanggal(f.tanggal)} {f.waktu} · {f.penanggung_jawab}</p>
                  </div>
                  {f.tanggal < today ? <Badge variant="destructive">Terlewat</Badge> : f.tanggal === today ? <Badge variant="warning">Hari ini</Badge> : null}
                  {detail && f.case_id && <Link href={`/kasus/${f.case_id}`} className="text-xs text-primary hover:underline">Buka</Link>}
                </li>))}</ul>}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
