"use client";
import * as React from "react";
import Link from "next/link";
import { Users, Plus, Upload, Download, Pencil, Trash2, Search, FileSpreadsheet } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { Student } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { exportRowsXlsx } from "@/lib/export/exporters";

const COLS = ["NIS", "NISN", "Nama", "Kelas", "Jenis Kelamin", "Tahun Ajaran", "Wali Kelas", "Tanggal Lahir", "Cita-cita", "Minat"];

export default function SiswaPage() {
  const { user, db, run, school } = useData();
  const { students } = useScoped();
  const confirm = useConfirm();
  const [q, setQ] = React.useState("");
  const [kelas, setKelas] = React.useState("");
  const [jk, setJk] = React.useState("");
  const [edit, setEdit] = React.useState<Partial<Student> | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  if (!user || !can(user, "students.view")) return <Forbidden />;
  const manage = can(user, "students.manage");
  const kelasList = [...new Set(students.map((s) => s.kelas))].sort();
  const list = students.filter((s) => (!q || s.nama.toLowerCase().includes(q.toLowerCase()) || s.nis.includes(q)) && (!kelas || s.kelas === kelas) && (!jk || s.jenis_kelamin === jk)).sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama));
  const openCases = (id: string) => db.cases.filter((c) => c.student_id === id && !["Selesai", "Dirujuk"].includes(c.status)).length;

  const del = async (s: Student) => {
    if (await confirm({ title: "Hapus data siswa?", message: <>Data <b>{s.nama}</b> beserta seluruh kasus, catatan, evaluasi, dan tindak lanjut terkait akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.</> }))
      run((r) => r.deleteStudent(s.id), "Data siswa dihapus.");
  };
  const exportXlsx = () => {
    exportRowsXlsx(`data-siswa-${school.tahun_ajaran_aktif.replace("/", "-")}.xlsx`, "Siswa", COLS, list.map((s) => [s.nis, s.nisn, s.nama, s.kelas, s.jenis_kelamin, s.tahun_ajaran, s.wali_kelas, s.tanggal_lahir, s.cita_cita, s.minat]));
    run((r) => r.audit("export", "students", null, `Ekspor ${list.length} data siswa ke Excel`));
  };

  return (
    <>
      <PageHeader title="Data Siswa" description={user.role === "wali_kelas" ? `Siswa kelas binaan ${user.kelas_binaan}` : "Kelola data siswa dan informasi pendukung layanan BK"} icon={Users}
        actions={manage && <>
          <Button variant="outline" onClick={exportXlsx}><Download /> Ekspor Excel</Button>
          <Button variant="outline" onClick={() => setImportOpen(true)}><Upload /> Impor Excel</Button>
          <Button onClick={() => setEdit({ jenis_kelamin: "L", tahun_ajaran: school.tahun_ajaran_aktif })}><Plus /> Tambah siswa</Button>
        </>} />
      <Card>
        <CardContent className="pt-4 sm:pt-5">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-8" placeholder="Cari nama atau NIS…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <Select className="sm:w-40" value={kelas} onChange={(e) => setKelas(e.target.value)}><option value="">Semua kelas</option>{kelasList.map((k) => <option key={k}>{k}</option>)}</Select>
            <Select className="sm:w-40" value={jk} onChange={(e) => setJk(e.target.value)}><option value="">Semua gender</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></Select>
          </div>
          <p className="mb-2 text-xs text-muted-foreground">{list.length} siswa</p>
          {list.length === 0 ? <Empty text="Tidak ada siswa yang cocok." /> : (
            <Table>
              <THead><TR><TH>NIS</TH><TH>Nama</TH><TH>Kelas</TH><TH className="hidden md:table-cell">L/P</TH><TH className="hidden lg:table-cell">Wali kelas</TH>{can(user, "cases.view") && <TH>Kasus aktif</TH>}<TH className="text-right">Aksi</TH></TR></THead>
              <TBody>{list.map((s) => (
                <TR key={s.id}>
                  <TD className="tabular-nums">{s.nis}</TD>
                  <TD className="font-medium">{can(user, "cases.view") ? <Link href={`/siswa/${s.id}`} className="hover:underline">{s.nama}</Link> : s.nama}</TD>
                  <TD>{s.kelas}</TD>
                  <TD className="hidden md:table-cell">{s.jenis_kelamin}</TD>
                  <TD className="hidden lg:table-cell">{s.wali_kelas}</TD>
                  {can(user, "cases.view") && <TD>{openCases(s.id) || "-"}</TD>}
                  <TD className="text-right">
                    {manage && <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setEdit(db.students.find((x) => x.id === s.id)!)}><Pencil /></Button>
                      <Button size="icon" variant="ghost" aria-label="Hapus" className="text-destructive" onClick={() => del(s)}><Trash2 /></Button>
                    </div>}
                    {user.role === "wali_kelas" && <Button size="sm" variant="outline" asChild><Link href={`/rujukan?siswa=${s.id}`}>Rujuk ke BK</Link></Button>}
                  </TD>
                </TR>))}</TBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {edit && <StudentForm initial={edit} onClose={() => setEdit(null)} />}
      {importOpen && <ImportDialog onClose={() => setImportOpen(false)} />}
    </>
  );
}

function StudentForm({ initial, onClose }: { initial: Partial<Student>; onClose: () => void }) {
  const { run } = useData();
  const [f, setF] = React.useState(initial);
  const set = (k: keyof Student) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = () => { if (run((r) => r.saveStudent(f), initial.id ? "Data siswa diperbarui." : "Siswa ditambahkan.")) onClose(); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={initial.id ? "Edit data siswa" : "Tambah siswa"} wide>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="NIS" required><Input value={f.nis ?? ""} onChange={set("nis")} /></Field>
          <Field label="NISN" hint="Opsional, 10 digit"><Input value={f.nisn ?? ""} onChange={set("nisn")} inputMode="numeric" /></Field>
          <Field label="Nama siswa" required className="sm:col-span-2"><Input value={f.nama ?? ""} onChange={set("nama")} /></Field>
          <Field label="Kelas" required><Input value={f.kelas ?? ""} onChange={set("kelas")} placeholder="mis. X-1" /></Field>
          <Field label="Jenis kelamin"><Select value={f.jenis_kelamin} onChange={set("jenis_kelamin")}><option value="L">Laki-laki</option><option value="P">Perempuan</option></Select></Field>
          <Field label="Tahun ajaran"><Input value={f.tahun_ajaran ?? ""} onChange={set("tahun_ajaran")} /></Field>
          <Field label="Wali kelas"><Input value={f.wali_kelas ?? ""} onChange={set("wali_kelas")} /></Field>
          <Field label="Tanggal lahir"><Input type="date" value={f.tanggal_lahir ?? ""} onChange={set("tanggal_lahir")} /></Field>
          <Field label="Cita-cita"><Input value={f.cita_cita ?? ""} onChange={set("cita_cita")} /></Field>
          <Field label="Minat/bakat" className="sm:col-span-2"><Input value={f.minat ?? ""} onChange={set("minat")} /></Field>
          <Field label="Informasi pendukung layanan BK (rahasia)" className="sm:col-span-2" hint="Hanya terlihat oleh guru BK. Catat hanya informasi yang relevan dan diperlukan."><Textarea value={f.catatan_pendukung ?? ""} onChange={set("catatan_pendukung")} /></Field>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={save}>Simpan</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const { run, school } = useData();
  const [rows, setRows] = React.useState<Partial<Student>[]>([]);
  const [result, setResult] = React.useState<{ ok: number; errors: string[] } | null>(null);
  const template = () => exportRowsXlsx("template-impor-siswa.xlsx", "Siswa", COLS, [["260100", "0091234567", "Nama Contoh (Fiktif)", "X-1", "L", school.tahun_ajaran_aktif, "Nama Wali Kelas", "2011-05-12", "Dokter", "Membaca"]]);
  const onFile = async (file: File) => {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
    const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]!]!, { defval: "", raw: false });
    const g = (r: Record<string, unknown>, k: string) => String(r[k] ?? r[k.toLowerCase()] ?? "").trim();
    setRows(data.slice(0, 2000).map((r) => ({
      nis: g(r, "NIS"), nisn: g(r, "NISN"), nama: g(r, "Nama"), kelas: g(r, "Kelas"),
      jenis_kelamin: (g(r, "Jenis Kelamin").toUpperCase().startsWith("P") ? "P" : "L") as "L" | "P",
      tahun_ajaran: g(r, "Tahun Ajaran") || school.tahun_ajaran_aktif, wali_kelas: g(r, "Wali Kelas"), tanggal_lahir: g(r, "Tanggal Lahir"),
      cita_cita: g(r, "Cita-cita"), minat: g(r, "Minat"),
    })));
    setResult(null);
  };
  const doImport = () => { const r = run((repo) => repo.importStudents(rows)); if (r) setResult(r); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Impor data siswa dari Excel" description="Kolom: NIS, NISN, Nama, Kelas, Jenis Kelamin (L/P), Tahun Ajaran, Wali Kelas, Tanggal Lahir, Cita-cita, Minat. NIS yang sudah ada akan diperbarui." wide>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={template}><FileSpreadsheet /> Unduh template</Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Upload className="h-4 w-4" /> Pilih berkas .xlsx
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} /></label>
          </div>
          {rows.length > 0 && !result && (
            <>
              <p className="text-sm">{rows.length} baris terbaca. Pratinjau 10 baris pertama:</p>
              <Table><THead><TR><TH>NIS</TH><TH>Nama</TH><TH>Kelas</TH><TH>L/P</TH></TR></THead><TBody>{rows.slice(0, 10).map((r, i) => <TR key={i}><TD>{r.nis}</TD><TD>{r.nama}</TD><TD>{r.kelas}</TD><TD>{r.jenis_kelamin}</TD></TR>)}</TBody></Table>
            </>
          )}
          {result && (
            <div className="rounded-md border p-3 text-sm">
              <p className="font-medium text-emerald-700 dark:text-emerald-300">{result.ok} data berhasil diimpor.</p>
              {result.errors.length > 0 && <><p className="mt-2 font-medium text-destructive">{result.errors.length} baris gagal:</p><ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-5 text-xs">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul></>}
            </div>
          )}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Tutup</Button>{rows.length > 0 && !result && <Button onClick={doImport}>Impor {rows.length} data</Button>}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
