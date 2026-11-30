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
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { exportRowsXlsx } from "@/lib/export/exporters";
import { cariSiswa, isRekapSekolah, jenjangDari, nisSementara, parseRekapSiswa, rapikanNamaSekolah, type Cell, type SiswaRekap } from "@/lib/import/rekap-siswa";
import { Badge } from "@/components/ui/badge";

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
  const kelasList = [...new Set(students.map((s) => s.kelas))].sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
  const list = students.filter((s) => (!q || s.nama.toLowerCase().includes(q.toLowerCase()) || s.nis.includes(q)) && (!kelas || s.kelas === kelas) && (!jk || s.jenis_kelamin === jk)).sort((a, b) => a.kelas.localeCompare(b.kelas, "id", { numeric: true }) || a.nama.localeCompare(b.nama));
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
                  <TD className="tabular-nums">{nisSementara(s) ? <Badge variant="warning" title={`NIS sementara ${s.nis} dari impor berkas rekap. Lengkapi NIS asli.`}>NIS belum diisi</Badge> : s.nis}</TD>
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

interface RekapDraft { berkas: string; sekolah?: string; kelas: string; siswa: SiswaRekap[]; peringatan: string[]; error?: string }

function ImportDialog({ onClose }: { onClose: () => void }) {
  const { run, school, db, mode, user } = useData();
  const [gantiSekolah, setGantiSekolah] = React.useState(true);
  const [rows, setRows] = React.useState<Partial<Student>[]>([]);
  const [rekap, setRekap] = React.useState<RekapDraft[]>([]);
  const [result, setResult] = React.useState<{ ok: number; skip?: number; errors: string[] } | null>(null);
  const template = () => exportRowsXlsx("template-impor-siswa.xlsx", "Siswa", COLS, [["260100", "0091234567", "Nama Contoh (Fiktif)", "X-1", "L", school.tahun_ajaran_aktif, "Nama Wali Kelas", "2011-05-12", "Dokter", "Membaca"]]);
  const onFiles = async (files: FileList) => {
    const XLSX = await import("xlsx");
    const tpl: Partial<Student>[] = [];
    const rk: RekapDraft[] = [];
    for (const file of [...files].slice(0, 40)) {
      try {
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
        const ws = wb.Sheets[wb.SheetNames[0]!]!;
        const grid = XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: false, defval: null, blankrows: true });
        if (isRekapSekolah(grid)) {
          const r = parseRekapSiswa(grid, file.name);
          rk.push({ berkas: file.name, ...r });
          continue;
        }
        const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "", raw: false });
        const g = (r: Record<string, unknown>, k: string) => String(r[k] ?? r[k.toLowerCase()] ?? "").trim();
        tpl.push(...data.slice(0, 2000).map((r) => ({
          nis: g(r, "NIS"), nisn: g(r, "NISN"), nama: g(r, "Nama"), kelas: g(r, "Kelas"),
          jenis_kelamin: (g(r, "Jenis Kelamin").toUpperCase().startsWith("P") ? "P" : "L") as "L" | "P",
          tahun_ajaran: g(r, "Tahun Ajaran") || school.tahun_ajaran_aktif, wali_kelas: g(r, "Wali Kelas"), tanggal_lahir: g(r, "Tanggal Lahir"),
          cita_cita: g(r, "Cita-cita"), minat: g(r, "Minat"),
        })));
      } catch (e) {
        rk.push({ berkas: file.name, kelas: "", siswa: [], peringatan: [], error: (e as Error).message });
      }
    }
    rk.sort((a, b) => a.kelas.localeCompare(b.kelas, "id", { numeric: true }));
    setRows(tpl); setRekap(rk); setResult(null);
  };
  const rekapOk = rekap.filter((r) => !r.error && r.siswa.length);
  const sekolahBerkas = rapikanNamaSekolah(rekapOk.find((r) => r.sekolah)?.sekolah ?? "");
  const tawarSekolah = !!sekolahBerkas && sekolahBerkas.toLowerCase() !== school.nama.toLowerCase() && can(user, "settings.school");
  const total = rows.length + rekapOk.reduce((a, r) => a + r.siswa.length, 0);
  const siap = total > 0 && rekapOk.every((r) => r.kelas.trim());
  const doImport = () => {
    const out = run((repo) => {
      const a = rows.length ? repo.importStudents(rows) : { ok: 0, errors: [] as string[] };
      const b = rekapOk.length ? repo.importRekapSiswa(rekapOk) : { baru: 0, sudahAda: 0, errors: [] as string[] };
      if (tawarSekolah && gantiSekolah) repo.saveSchool({ ...repo.school, nama: sekolahBerkas, jenjang: jenjangDari(sekolahBerkas) || repo.school.jenjang });
      return { ok: a.ok + b.baru, skip: b.sudahAda, errors: [...a.errors, ...b.errors] };
    });
    if (out) setResult(out);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Impor data siswa dari Excel" description="Dua format diterima: (1) template SIBIKA (kolom NIS, NISN, Nama, Kelas, Jenis Kelamin, ...), NIS yang sudah ada diperbarui; (2) berkas rekap kelas dari sekolah (kolom NO, NAMA SISWA, JK dan tulisan KELAS : ...). Dari berkas rekap hanya nama, L/P, dan kelas yang diambil. Boleh memilih beberapa berkas sekaligus." wide>
        <div className="space-y-3">
          {mode === "demo" && <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"><b>Mode demo:</b> berkas dibaca di peramban ini dan datanya hanya tersimpan di perangkat ini, tidak dikirim ke server. Untuk data siswa sungguhan dalam jangka panjang, gunakan SIBIKA yang sudah terhubung ke Supabase sekolah.</p>}
          {!result && <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={template}><FileSpreadsheet /> Unduh template</Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Upload className="h-4 w-4" /> Pilih berkas .xlsx
              <input type="file" multiple accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.length && onFiles(e.target.files)} /></label>
          </div>}
          {rows.length > 0 && !result && (
            <>
              <p className="text-sm">Template SIBIKA: {rows.length} baris terbaca. Pratinjau 10 baris pertama:</p>
              <Table><THead><TR><TH>NIS</TH><TH>Nama</TH><TH>Kelas</TH><TH>L/P</TH></TR></THead><TBody>{rows.slice(0, 10).map((r, i) => <TR key={i}><TD>{r.nis}</TD><TD>{r.nama}</TD><TD>{r.kelas}</TD><TD>{r.jenis_kelamin}</TD></TR>)}</TBody></Table>
            </>
          )}
          {rekap.length > 0 && !result && (
            <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
              {tawarSekolah && <div className="rounded-md border bg-secondary/40 p-2 text-sm"><Checkbox checked={gantiSekolah} onChange={setGantiSekolah} label={<>Jadikan <b>{sekolahBerkas}</b> sebagai nama sekolah (sekarang: {school.nama || "-"}). Bisa diubah lagi di Pengaturan.</>} /></div>}
              <p className="text-sm">Berkas rekap kelas: {rekapOk.length} berkas, {rekapOk.reduce((a, r) => a + r.siswa.length, 0)} siswa.</p>
              {rekap.map((r, i) => r.error ? (
                <div key={r.berkas + i} className="rounded-md border border-destructive/40 p-2 text-sm"><b>{r.berkas}</b>: <span className="text-destructive">{r.error}</span></div>
              ) : (
                <div key={r.berkas + i} className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
                  <span className="min-w-0 flex-1 truncate" title={r.berkas}>{r.berkas}</span>
                  <Badge variant="muted">{r.siswa.length} siswa · {r.siswa.filter((x) => x.jk === "L").length} L / {r.siswa.filter((x) => x.jk === "P").length} P</Badge>
                  <Badge variant="outline">{r.siswa.filter((x) => cariSiswa(db.students, x.nama, r.kelas)).length} sudah ada</Badge>
                  <label className="flex items-center gap-1 text-xs">Kelas <Input className="h-8 w-20" value={r.kelas} onChange={(e) => setRekap((d) => d.map((x, j) => (j === i ? { ...x, kelas: e.target.value } : x)))} /></label>
                  {r.peringatan.length > 0 && <p className="w-full text-xs text-amber-700 dark:text-amber-300">{r.peringatan.join(" ")}</p>}
                </div>
              ))}
            </div>
          )}
          {result && (
            <div className="rounded-md border p-3 text-sm">
              <p className="font-medium text-emerald-700 dark:text-emerald-300">{result.ok} data siswa berhasil diimpor.</p>
              {!!result.skip && <p className="text-muted-foreground">{result.skip} siswa dilewati karena nama dan kelasnya sudah terdaftar.</p>}
              {rekapOk.length > 0 && result.ok > 0 && <p className="text-muted-foreground">Siswa dari berkas rekap memakai NIS sementara (tanda &quot;NIS belum diisi&quot;). Lengkapi NIS/NISN asli melalui tombol Edit.</p>}
              {result.errors.length > 0 && <><p className="mt-2 font-medium text-destructive">{result.errors.length} baris gagal:</p><ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-5 text-xs">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul></>}
            </div>
          )}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>{result ? "Selesai" : "Tutup"}</Button>{total > 0 && !result && <Button disabled={!siap} onClick={doImport}>Impor {total} siswa</Button>}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
