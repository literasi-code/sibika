"use client";
import * as React from "react";
import Link from "next/link";
import { Archive, Upload, Lock, Download, Trash2 } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { useConfirm } from "@/components/ui/confirm";
import { openFile, removeFile, uploadFile } from "@/lib/files";
import { programLabel } from "@/lib/engine/report";
import { fmtBytes, fmtTanggal } from "@/lib/utils";

interface Row { id: string; nama: string; kategori: string; tanggal: string; rahasia: boolean; status?: string; href?: string; file?: { path: string; ukuran: number; docId: string } }

export default function ArsipPage() {
  const { user, db, run, school, toast } = useData();
  const { caseIds } = useScoped();
  const confirm = useConfirm();
  const [q, setQ] = React.useState("");
  const [kat, setKat] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  if (!user || !can(user, "archive.view")) return <Forbidden />;
  const conf = can(user, "archive.view_confidential");
  const rows: Row[] = [
    ...[...db.annual_programs, ...db.semester_programs].map((p) => ({ id: p.id, nama: p.judul, kategori: programLabel(p.jenis), tanggal: p.updated_at, rahasia: false, status: p.status, href: `${db.annual_programs.includes(p) ? "/program-tahunan" : "/program-semester"}?id=${p.id}` })),
    ...db.rpl_documents.map((r) => ({ id: r.id, nama: r.judul, kategori: "RPL", tanggal: r.updated_at, rahasia: !!r.case_id, status: r.status, href: `/rpl/${r.id}` })),
    ...db.reports.map((r) => ({ id: r.id, nama: r.judul, kategori: "Laporan", tanggal: r.updated_at, rahasia: !r.agregat, status: r.status, href: `/laporan?id=${r.id}` })),
    ...db.documents.filter((d) => !d.ref_id || d.ref_type !== "case" || caseIds.has(d.ref_id)).map((d) => ({ id: d.id, nama: d.nama, kategori: d.kategori, tanggal: d.created_at, rahasia: d.rahasia, file: { path: d.storage_path, ukuran: d.ukuran, docId: d.id } })),
  ].filter((r) => conf || !r.rahasia).filter((r) => (!q || r.nama.toLowerCase().includes(q.toLowerCase())) && (!kat || r.kategori === kat)).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const kategori = [...new Set(rows.map((r) => r.kategori))].sort();
  const upload = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    try { for (const f of Array.from(files)) { const l = await uploadFile(f, school.id); run((r) => r.addDocument({ nama: l.nama, kategori: "Dokumen umum", ref_type: null, ref_id: null, rahasia: true, tipe: l.tipe, ukuran: l.ukuran, storage_path: l.path }), "Dokumen diunggah."); } }
    catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Arsip Dokumen" description="Program, RPL, laporan, dan lampiran tersimpan. Dokumen rahasia hanya terlihat oleh guru BK." icon={Archive}
        actions={conf && <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Upload className="h-4 w-4" />{busy ? "Mengunggah…" : "Unggah dokumen"}<input type="file" multiple className="hidden" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" onChange={(e) => upload(e.target.files)} /></label>} />
      <Card><CardContent className="pt-4">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row"><Input placeholder="Cari dokumen…" value={q} onChange={(e) => setQ(e.target.value)} /><Select className="sm:w-64" value={kat} onChange={(e) => setKat(e.target.value)}><option value="">Semua kategori</option>{kategori.map((k) => <option key={k}>{k}</option>)}</Select></div>
        {rows.length === 0 ? <Empty text="Tidak ada dokumen." /> : <Table><THead><TR><TH>Nama dokumen</TH><TH>Kategori</TH><TH className="hidden md:table-cell">Tanggal</TH><TH>Status</TH><TH /></TR></THead><TBody>{rows.map((r) => (
          <TR key={r.kategori + r.id}><TD className="font-medium"><span className="inline-flex items-center gap-1">{r.rahasia && <Lock className="h-3 w-3 text-muted-foreground" aria-label="Rahasia" />}{r.href ? <Link href={r.href} className="text-primary hover:underline">{r.nama}</Link> : r.nama}</span></TD><TD>{r.kategori}</TD><TD className="hidden md:table-cell">{fmtTanggal(r.tanggal)}</TD><TD>{r.status ? <Badge variant={r.status === "disahkan" || r.status === "final" ? "accent" : "muted"}>{r.status}</Badge> : r.file && <span className="text-xs text-muted-foreground">{fmtBytes(r.file.ukuran)}</span>}</TD>
            <TD className="text-right">{r.file && <div className="flex justify-end"><Button size="icon" variant="ghost" aria-label="Unduh" onClick={() => openFile(r.file!.path, r.nama).then(() => run((x) => x.audit("view", "documents", r.id, `Membuka dokumen ${r.nama}`))).catch((e) => toast(e.message, "error"))}><Download /></Button>{conf && <Button size="icon" variant="ghost" className="text-destructive" aria-label="Hapus" onClick={async () => { if (await confirm({ title: "Hapus dokumen?", message: r.nama })) { await removeFile(r.file!.path); run((x) => x.deleteDocument(r.file!.docId), "Dokumen dihapus."); } }}><Trash2 /></Button>}</div>}</TD></TR>))}</TBody></Table>}
      </CardContent></Card>
    </>
  );
}
