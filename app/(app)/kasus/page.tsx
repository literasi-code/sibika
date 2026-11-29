"use client";
import * as React from "react";
import Link from "next/link";
import { FileWarning, Plus, Search, ShieldAlert, Lock, Download } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { BIDANG, KATEGORI, STATUS_COLOR, STATUS_KASUS, URGENSI, URGENSI_COLOR } from "@/lib/constants";
import { cn, fmtTanggal } from "@/lib/utils";
import { exportRowsXlsx } from "@/lib/export/exporters";

export default function KasusPage() {
  const { user, db, run } = useData();
  const { cases } = useScoped();
  const [q, setQ] = React.useState("");
  const [f, setF] = React.useState({ status: "", bidang: "", kategori: "", urgensi: "", kelas: "" });
  if (!user || !can(user, "cases.view")) return <Forbidden />;
  const nama = (id: string) => db.students.find((s) => s.id === id)?.nama ?? "-";
  const kelasList = [...new Set(cases.map((c) => c.kelas))].sort();
  const list = cases.filter((c) =>
    (!q || c.nomor_kasus.toLowerCase().includes(q.toLowerCase()) || nama(c.student_id).toLowerCase().includes(q.toLowerCase()) || c.deskripsi.toLowerCase().includes(q.toLowerCase())) &&
    (!f.status || c.status === f.status) && (!f.bidang || c.bidang === f.bidang) && (!f.kategori || c.kategori === f.kategori) && (!f.urgensi || c.urgensi === f.urgensi) && (!f.kelas || c.kelas === f.kelas),
  ).sort((a, b) => b.tanggal_kejadian.localeCompare(a.tanggal_kejadian));
  const sel = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const exp = () => {
    exportRowsXlsx("rekap-kasus.xlsx", "Kasus", ["No. kasus", "Tanggal", "Kelas", "Bidang", "Kategori", "Urgensi", "Status"], list.map((c) => [c.nomor_kasus, c.tanggal_kejadian, c.kelas, c.bidang, c.kategori, c.urgensi, c.status]));
    run((r) => r.audit("export", "cases", null, `Ekspor rekap ${list.length} kasus (tanpa nama siswa)`));
  };
  return (
    <>
      <PageHeader title="Catatan Kasus" description="Pencatatan kasus dan permasalahan siswa beserta timeline perkembangannya" icon={FileWarning}
        actions={<><Button variant="outline" onClick={exp}><Download /> Rekap Excel</Button>{can(user, "cases.manage") && <Button asChild><Link href="/kasus/baru"><Plus /> Catat kasus</Link></Button>}</>} />
      <Card><CardContent className="pt-4 sm:pt-5">
        <div className="mb-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <div className="relative sm:col-span-3 lg:col-span-1"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-8" placeholder="Cari…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Select value={f.status} onChange={sel("status")}><option value="">Semua status</option>{STATUS_KASUS.map((s) => <option key={s}>{s}</option>)}</Select>
          <Select value={f.bidang} onChange={sel("bidang")}><option value="">Semua bidang</option>{BIDANG.map((s) => <option key={s}>{s}</option>)}</Select>
          <Select value={f.kategori} onChange={sel("kategori")}><option value="">Semua kategori</option>{KATEGORI.map((s) => <option key={s.nama}>{s.nama}</option>)}</Select>
          <Select value={f.urgensi} onChange={sel("urgensi")}><option value="">Semua urgensi</option>{URGENSI.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>
          <Select value={f.kelas} onChange={sel("kelas")}><option value="">Semua kelas</option>{kelasList.map((s) => <option key={s}>{s}</option>)}</Select>
        </div>
        <p className="mb-2 text-xs text-muted-foreground">{list.length} kasus</p>
        {list.length === 0 ? <Empty text="Tidak ada kasus yang cocok." /> : (
          <Table>
            <THead><TR><TH>No. kasus</TH><TH>Siswa</TH><TH className="hidden md:table-cell">Tanggal</TH><TH className="hidden lg:table-cell">Bidang · Kategori</TH><TH>Urgensi</TH><TH>Status</TH></TR></THead>
            <TBody>{list.map((c) => (
              <TR key={c.id}>
                <TD><Link href={`/kasus/${c.id}`} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">{c.nomor_kasus}{c.rahasia && <Lock className="h-3 w-3" aria-label="Rahasia" />}{c.indikasi_keselamatan && <ShieldAlert className="h-3.5 w-3.5 text-rose-600" aria-label="Indikasi keselamatan" />}</Link></TD>
                <TD><span className="font-medium">{nama(c.student_id)}</span><span className="block text-xs text-muted-foreground">{c.kelas}</span></TD>
                <TD className="hidden md:table-cell">{fmtTanggal(c.tanggal_kejadian)}</TD>
                <TD className="hidden lg:table-cell">{c.bidang} · {c.kategori}</TD>
                <TD><span className={cn("rounded-full px-2 py-0.5 text-xs", URGENSI_COLOR[c.urgensi])}>{c.urgensi}</span></TD>
                <TD><span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-xs", STATUS_COLOR[c.status])}>{c.status}</span></TD>
              </TR>))}</TBody>
          </Table>
        )}
      </CardContent></Card>
    </>
  );
}
