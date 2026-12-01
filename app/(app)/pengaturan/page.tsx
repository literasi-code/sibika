"use client";
import * as React from "react";
import { Settings, Save, Plus, Pencil, UserX, KeyRound, Download, Upload, Trash2, ShieldCheck, RotateCcw } from "lucide-react";
import { useData } from "@/lib/data/store";
import { can, permissionsOf } from "@/lib/auth/permissions";
import type { DB, Profile, Role, School } from "@/lib/data/types";
import { PageHeader, Forbidden, Empty } from "@/components/ui/misc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { ROLE_LABEL } from "@/lib/constants";
import { setPassword } from "@/lib/data/local";
import { downloadText } from "@/lib/export/exporters";
import { parseGuru, parseSekolah, type Cell, type GuruRow } from "@/lib/import/guru";
import { fmtTanggal, todayStr } from "@/lib/utils";

export default function PengaturanPage() {
  const { user, school, run, mode } = useData();
  const [s, setS] = React.useState<School>(school);
  React.useEffect(() => setS(school), [school]);
  if (!user || !(can(user, "settings.school") || can(user, "users.manage"))) return <Forbidden />;
  const admin = can(user, "users.manage");
  const tx = (k: keyof School) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setS({ ...s, [k]: e.target.value });
  const setP = (k: keyof School["pengaturan"], v: number | boolean | string) => setS({ ...s, pengaturan: { ...s.pengaturan, [k]: v } });
  const save = () => run((r) => r.saveSchool({ ...s, dasar_hukum: s.dasar_hukum.filter((x) => x.trim()) }), "Pengaturan disimpan.");

  return (
    <>
      <PageHeader title="Pengaturan" icon={Settings} description="Identitas sekolah, keamanan, akun pengguna, cadangan data, dan audit log" />
      <Tabs defaultValue="sekolah">
        <TabsList>
          <TabsTrigger value="sekolah">Sekolah</TabsTrigger>
          <TabsTrigger value="keamanan">Keamanan & privasi</TabsTrigger>
          {admin && <TabsTrigger value="akun">Akun pengguna</TabsTrigger>}
          {admin && <TabsTrigger value="backup">Backup & restore</TabsTrigger>}
          {can(user, "audit.view") && <TabsTrigger value="audit">Audit log</TabsTrigger>}
        </TabsList>
        <TabsContent value="sekolah">
          <Card><CardContent className="grid gap-3 pt-5 sm:grid-cols-2">
            <Field label="Nama sekolah" className="sm:col-span-2"><Input value={s.nama} onChange={tx("nama")} /></Field>
            <Field label="NPSN"><Input value={s.npsn} onChange={tx("npsn")} /></Field>
            <Field label="Jenjang"><Input value={s.jenjang} onChange={tx("jenjang")} /></Field>
            <Field label="Alamat" className="sm:col-span-2"><Input value={s.alamat} onChange={tx("alamat")} /></Field>
            <Field label="Kota/Kabupaten"><Input value={s.kota} onChange={tx("kota")} /></Field>
            <Field label="Provinsi"><Input value={s.provinsi} onChange={tx("provinsi")} /></Field>
            <Field label="Kepala sekolah"><Input value={s.kepala_sekolah} onChange={tx("kepala_sekolah")} /></Field>
            <Field label="NIP kepala sekolah"><Input value={s.nip_kepala} onChange={tx("nip_kepala")} /></Field>
            <Field label="Tahun ajaran aktif" hint="Format 2026/2027"><Input value={s.tahun_ajaran_aktif} onChange={tx("tahun_ajaran_aktif")} /></Field>
            <Field label="Semester aktif"><Select value={s.semester_aktif} onChange={tx("semester_aktif")}><option>Ganjil</option><option>Genap</option></Select></Field>
            <Field label="Prefiks nomor kasus"><Input value={s.pengaturan.nomor_kasus_prefix} onChange={(e) => setP("nomor_kasus_prefix", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} /></Field>
            <div />
            <Field label="Visi"><Textarea value={s.visi} onChange={tx("visi")} /></Field>
            <Field label="Misi"><Textarea value={s.misi} onChange={tx("misi")} /></Field>
            <Field label="Dasar hukum program BK (satu per baris)" className="sm:col-span-2" hint="Dipakai otomatis pada generator program. Sesuaikan dengan regulasi dan pedoman yang berlaku di sekolah Anda."><Textarea rows={6} value={s.dasar_hukum.join("\n")} onChange={(e) => setS({ ...s, dasar_hukum: e.target.value.split("\n") })} /></Field>
            <div className="sm:col-span-2"><Button onClick={save}><Save /> Simpan</Button></div>
          </CardContent></Card>
        </TabsContent>
        <TabsContent value="keamanan">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader><CardTitle className="text-base">Sesi & AI</CardTitle></CardHeader><CardContent className="space-y-3">
              <Field label="Session timeout (menit tanpa aktivitas)"><Input type="number" min={5} max={240} value={s.pengaturan.session_timeout_menit} onChange={(e) => setP("session_timeout_menit", Number(e.target.value))} /></Field>
              <Checkbox checked={s.pengaturan.ai_aktif} onChange={(v) => setP("ai_aktif", v)} label="Izinkan AI eksternal bila API key telah dikonfigurasi di server (data selalu dianonimkan). Bila nonaktif, AI Assistant memakai rule-based." />
              <Button onClick={save}><Save /> Simpan</Button>
            </CardContent></Card>
            <RetentionCard s={s} setP={setP} save={save} />
            <Card className="lg:col-span-2"><CardHeader><CardTitle className="text-base">Matriks hak akses</CardTitle><CardDescription>Ditegakkan di aplikasi dan di basis data (Row Level Security).</CardDescription></CardHeader><CardContent>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <div key={r} className="rounded-md border p-3"><p className="mb-1 font-medium">{ROLE_LABEL[r]}</p><ul className="space-y-0.5 text-xs text-muted-foreground">{permissionsOf(r).map((p) => <li key={p}>• {p}</li>)}</ul></div>)}</div>
            </CardContent></Card>
            <Card className="lg:col-span-2"><CardContent className="flex items-start gap-2 pt-5 text-sm"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><div>
              <p className="font-medium">Mode data: {mode === "demo" ? "Demo (penyimpanan lokal peramban, data fiktif)" : "Produksi (Supabase)"}</p>
              <p className="text-muted-foreground">{mode === "demo" ? "Kata sandi di-hash PBKDF2 dan data tersimpan hanya di peramban ini. Jangan memasukkan data siswa nyata pada mode demo." : "Autentikasi Supabase Auth (bcrypt), Row Level Security, enkripsi kolom sensitif (pgcrypto), penyimpanan dokumen privat, dan audit log berbasis trigger."}</p></div></CardContent></Card>
          </div>
        </TabsContent>
        {admin && <TabsContent value="akun"><UsersTab /></TabsContent>}
        {admin && <TabsContent value="backup"><BackupTab /></TabsContent>}
        {can(user, "audit.view") && <TabsContent value="audit"><AuditTab /></TabsContent>}
      </Tabs>
    </>
  );
}

function RetentionCard({ s, setP, save }: { s: School; setP: (k: keyof School["pengaturan"], v: number) => void; save: () => void }) {
  const { user, run } = useData();
  const confirm = useConfirm();
  return (
    <Card><CardHeader><CardTitle className="text-base">Retensi & penghapusan data</CardTitle><CardDescription>Kasus berstatus selesai/dirujuk yang melewati masa retensi dapat dihapus permanen.</CardDescription></CardHeader><CardContent className="space-y-3">
      <Field label="Masa retensi (tahun)"><Input type="number" min={1} max={20} value={s.pengaturan.retensi_tahun} onChange={(e) => setP("retensi_tahun", Number(e.target.value))} /></Field>
      <div className="flex flex-wrap gap-2"><Button onClick={save}><Save /> Simpan</Button>
        {user && can(user, "backup.manage") && <Button variant="destructive" onClick={async () => { if (await confirm({ title: "Jalankan penghapusan retensi?", message: `Semua kasus selesai/dirujuk yang terakhir diperbarui lebih dari ${s.pengaturan.retensi_tahun} tahun lalu akan dihapus permanen beserta data terkait. Pastikan sudah membuat cadangan.` })) { const n = run((r) => r.purgeRetention()); if (n !== undefined) run(() => n, `${n} kasus dihapus sesuai kebijakan retensi.`); } }}><Trash2 /> Jalankan retensi</Button>}</div>
    </CardContent></Card>
  );
}

type Kredensial = { nama: string; email: string; password: string };

/** Menampilkan kata sandi sementara akun baru sekali saja, beserta unduhan Excel untuk dibagikan. */
function KredensialDialog({ list, catatan, onClose }: { list: Kredensial[]; catatan?: string[]; onClose: () => void }) {
  const unduh = async () => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Nama", "Email (untuk masuk)", "Kata sandi sementara"], ...list.map((k) => [k.nama, k.email, k.password])]), "Akun");
    XLSX.writeFile(wb, `akun-sibika-${todayStr()}.xlsx`);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent wide title="Kata sandi sementara" description="Catat atau unduh sekarang: kata sandi ini hanya ditampilkan sekali. Serahkan langsung ke pemilik akun dan minta mereka menggantinya lewat menu nama (pojok kanan atas) → Ganti kata sandi.">
      {catatan && <ul className="mb-3 list-disc space-y-1 rounded-md border p-3 pl-6 text-sm">{catatan.map((h) => <li key={h}>{h}</li>)}</ul>}
      <div className="max-h-[50vh] overflow-y-auto"><Table><THead><TR><TH>Nama</TH><TH>Email (untuk masuk)</TH><TH>Kata sandi sementara</TH></TR></THead><TBody>{list.map((k) => (
        <TR key={k.email}><TD className="font-medium">{k.nama}</TD><TD className="text-xs">{k.email}</TD><TD className="font-mono text-sm">{k.password}</TD></TR>))}</TBody></Table></div>
      <p className="mt-2 text-xs text-muted-foreground">Berkas unduhan berisi kata sandi. Hapus berkas setelah dibagikan dan jangan dikirim ke grup.</p>
      <DialogFooter><Button variant="outline" onClick={unduh}><Download /> Unduh (.xlsx)</Button><Button onClick={onClose}>Selesai</Button></DialogFooter>
    </DialogContent></Dialog>
  );
}

function UsersTab() {
  const { db, run, mode, toast, user, reload } = useData();
  const confirm = useConfirm();
  const [kred, setKred] = React.useState<{ list: Kredensial[]; catatan?: string[] } | null>(null);
  const [edit, setEdit] = React.useState<Partial<Profile> | null>(null);
  const [pw, setPw] = React.useState<{ p: Profile; v: string } | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const kelasList = [...new Set(db.students.map((s) => s.kelas))].sort();
  const saveUser = async () => {
    if (!edit) return;
    if (mode === "supabase" && !edit.id) {
      const res = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(edit) });
      const j = (await res.json()) as { error?: string; email?: string; password?: string };
      if (!res.ok) return toast(j.error ?? "Gagal membuat akun.", "error");
      setEdit(null);
      setKred({ list: [{ nama: edit.nama ?? "", email: j.email!, password: j.password! }] });
      await reload();
      return;
    }
    const p = run((r) => r.saveProfile(edit), "Akun disimpan.");
    if (p && !edit.id && mode === "demo") { await setPassword(p.email, "sibika123"); toast("Kata sandi awal: sibika123 (minta pengguna menggantinya).", "info"); }
    if (p) setEdit(null);
  };
  return (
    <Card><CardHeader className="flex-row items-center justify-between"><div><CardTitle className="text-base">Akun pengguna</CardTitle><CardDescription>Administrator mengelola akun dan peran. Akun dinonaktifkan, bukan dihapus, agar audit log tetap utuh.</CardDescription></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setImportOpen(true)}><Upload /> Impor data guru</Button><Button size="sm" onClick={() => setEdit({ role: "guru_bk", aktif: true })}><Plus /> Tambah akun</Button></div></CardHeader>
      {importOpen && <ImportGuruDialog onClose={() => setImportOpen(false)} onKredensial={setKred} />}
      {kred && <KredensialDialog list={kred.list} catatan={kred.catatan} onClose={() => setKred(null)} />}
      <CardContent><Table><THead><TR><TH>Nama</TH><TH>Email</TH><TH>Peran</TH><TH>Status</TH><TH /></TR></THead><TBody>{db.profiles.map((p) => (
        <TR key={p.id}><TD className="font-medium">{p.nama}</TD><TD className="text-xs">{p.email}</TD><TD>{ROLE_LABEL[p.role]}{p.kelas_binaan && ` ${p.kelas_binaan}`}</TD><TD><Badge variant={p.aktif ? "accent" : "muted"}>{p.aktif ? "aktif" : "nonaktif"}</Badge></TD>
          <TD className="text-right"><div className="flex justify-end">
            <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setEdit(p)}><Pencil /></Button>
            {mode === "demo" ? <Button size="icon" variant="ghost" aria-label="Atur ulang kata sandi" onClick={() => setPw({ p, v: "" })}><KeyRound /></Button>
              : p.id !== user?.id && <Button size="icon" variant="ghost" aria-label="Atur ulang kata sandi" onClick={async () => {
                if (!(await confirm({ title: "Atur ulang kata sandi?", message: `${p.nama} akan mendapat kata sandi sementara baru. Kata sandi lamanya tidak berlaku lagi.`, confirmText: "Atur ulang" }))) return;
                const res = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id }) });
                const j = (await res.json()) as { error?: string; email?: string; password?: string };
                if (!res.ok) return toast(j.error ?? "Gagal mengatur ulang kata sandi.", "error");
                setKred({ list: [{ nama: p.nama, email: j.email!, password: j.password! }] });
              }}><KeyRound /></Button>}
            {p.aktif && p.id !== user?.id && <Button size="icon" variant="ghost" className="text-destructive" aria-label="Nonaktifkan" onClick={async () => (await confirm({ title: "Nonaktifkan akun?", message: `${p.nama} tidak dapat masuk lagi.`, confirmText: "Nonaktifkan" })) && run((r) => r.deleteProfile(p.id), "Akun dinonaktifkan.")}><UserX /></Button>}
            {!p.aktif && <Button size="sm" variant="ghost" onClick={() => run((r) => r.saveProfile({ ...p, aktif: true }), "Akun diaktifkan.")}>Aktifkan</Button>}
          </div></TD></TR>))}</TBody></Table></CardContent>
      {edit && <Dialog open onOpenChange={(o) => !o && setEdit(null)}><DialogContent title={edit.id ? "Edit akun" : "Tambah akun"}>
        <div className="grid gap-3">
          <Field label="Nama" required><Input value={edit.nama ?? ""} onChange={(e) => setEdit({ ...edit, nama: e.target.value })} /></Field>
          <Field label="Email" required><Input type="email" value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} disabled={!!edit.id && mode === "supabase"} /></Field>
          <Field label="NIP"><Input value={edit.nip ?? ""} onChange={(e) => setEdit({ ...edit, nip: e.target.value })} /></Field>
          <Field label="Peran" required><Select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Field>
          {edit.role === "wali_kelas" && <Field label="Kelas binaan" required><Select value={edit.kelas_binaan ?? ""} onChange={(e) => setEdit({ ...edit, kelas_binaan: e.target.value })}><option value="">— pilih —</option>{kelasList.map((k) => <option key={k}>{k}</option>)}</Select></Field>}
        </div>
        <DialogFooter><Button variant="outline" onClick={() => setEdit(null)}>Batal</Button><Button onClick={saveUser}>Simpan</Button></DialogFooter>
      </DialogContent></Dialog>}
      {pw && <Dialog open onOpenChange={(o) => !o && setPw(null)}><DialogContent title={`Atur ulang kata sandi: ${pw.p.nama}`}>
        <Field label="Kata sandi baru" hint="Minimal 8 karakter, kombinasi huruf dan angka."><Input type="password" value={pw.v} onChange={(e) => setPw({ ...pw, v: e.target.value })} /></Field>
        <DialogFooter><Button variant="outline" onClick={() => setPw(null)}>Batal</Button><Button onClick={async () => { if (pw.v.length < 8 || !/\d/.test(pw.v) || !/[a-z]/i.test(pw.v)) return toast("Kata sandi minimal 8 karakter dan memuat huruf serta angka.", "error"); await setPassword(pw.p.email, pw.v); run((r) => r.audit("update", "profiles", pw.p.id, `Atur ulang kata sandi ${pw.p.email}`), "Kata sandi diperbarui."); setPw(null); }}>Simpan</Button></DialogFooter>
      </DialogContent></Dialog>}
    </Card>
  );
}

function BackupTab() {
  const { db, run, mode, toast, resetDemo } = useData();
  const confirm = useConfirm();
  const backup = () => { downloadText(JSON.stringify({ app: "SIBIKA", versi: 1, dibuat: new Date().toISOString(), data: db }, null, 1), `sibika-backup-${todayStr()}.json`); run((r) => r.audit("export", "-", null, "Membuat berkas cadangan lengkap")); };
  const restore = async (file: File) => {
    try {
      const j = JSON.parse(await file.text()) as { app?: string; data?: DB };
      if (j.app !== "SIBIKA" || !j.data) throw new Error("Berkas bukan cadangan SIBIKA.");
      if (await confirm({ title: "Pulihkan data dari cadangan?", message: "Seluruh data saat ini akan diganti dengan isi berkas cadangan.", confirmText: "Pulihkan" })) run((r) => r.restore(j.data!), "Data dipulihkan.");
    } catch (e) { toast((e as Error).message, "error"); }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader><CardTitle className="text-base">Cadangan</CardTitle><CardDescription>Berkas cadangan memuat data rahasia siswa. Simpan terenkripsi dan batasi aksesnya.</CardDescription></CardHeader><CardContent><Button onClick={backup}><Download /> Unduh cadangan (.json)</Button>
        {mode === "supabase" && <p className="mt-2 text-xs text-muted-foreground">Pada produksi, gunakan juga backup terjadwal Supabase (Point-in-Time Recovery) dan <code>pg_dump</code>; lihat README.</p>}</CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">Pemulihan</CardTitle></CardHeader><CardContent className="space-y-2">
        {mode === "demo" ? <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2 text-sm hover:bg-muted"><Upload className="h-4 w-4" /> Pilih berkas cadangan<input type="file" accept=".json" className="hidden" onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} /></label>
          : <p className="text-sm text-muted-foreground">Pemulihan produksi dilakukan melalui Supabase (PITR/pg_restore) oleh administrator basis data.</p>}
        {mode === "demo" && <Button variant="outline" onClick={async () => (await confirm({ title: "Atur ulang data demo?", message: "Data demo dikembalikan ke data fiktif awal." , confirmText: "Atur ulang"})) && resetDemo()}><RotateCcw /> Atur ulang data demo</Button>}
      </CardContent></Card>
    </div>
  );
}

function AuditTab() {
  const { db } = useData();
  const [q, setQ] = React.useState("");
  const [aksi, setAksi] = React.useState("");
  const list = db.audit_logs.filter((l) => (!q || `${l.user_nama} ${l.ringkasan} ${l.tabel}`.toLowerCase().includes(q.toLowerCase())) && (!aksi || l.aksi === aksi)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 300);
  const aksiList = [...new Set(db.audit_logs.map((l) => l.aksi))].sort();
  return (
    <Card><CardHeader><CardTitle className="text-base">Audit log akses dan perubahan data</CardTitle><CardDescription>Catatan tidak dapat diubah dari aplikasi. Menampilkan 300 entri terbaru.</CardDescription></CardHeader><CardContent>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row"><Input placeholder="Cari pengguna atau aktivitas…" value={q} onChange={(e) => setQ(e.target.value)} /><Select className="sm:w-48" value={aksi} onChange={(e) => setAksi(e.target.value)}><option value="">Semua aksi</option>{aksiList.map((a) => <option key={a}>{a}</option>)}</Select></div>
      {list.length === 0 ? <Empty text="Tidak ada entri." /> : <Table><THead><TR><TH>Waktu</TH><TH>Pengguna</TH><TH>Aksi</TH><TH>Objek</TH><TH>Ringkasan</TH></TR></THead><TBody>{list.map((l) => (
        <TR key={l.id}><TD className="whitespace-nowrap text-xs">{fmtTanggal(l.created_at)} {l.created_at.slice(11, 16)}</TD><TD className="text-xs">{l.user_nama}<span className="block text-muted-foreground">{ROLE_LABEL[l.role]}</span></TD><TD><Badge variant={l.aksi === "delete" ? "destructive" : l.aksi === "view" ? "muted" : "default"}>{l.aksi}</Badge></TD><TD className="text-xs">{l.tabel}</TD><TD className="text-xs">{l.ringkasan}</TD></TR>))}</TBody></Table>}
    </CardContent></Card>
  );
}

function ImportGuruDialog({ onClose, onKredensial }: { onClose: () => void; onKredensial: (k: { list: Kredensial[]; catatan?: string[] }) => void }) {
  const { run, mode, toast, school, db, reload } = useData();
  const [rows, setRows] = React.useState<GuruRow[]>([]);
  const [sekolah, setSekolah] = React.useState<Partial<School>>({});
  const [domain, setDomain] = React.useState(mode === "demo" ? "sekolah.test" : "");
  const [busy, setBusy] = React.useState(false);
  const [hasil, setHasil] = React.useState<string[] | null>(null);
  const template = async () => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ["Nama", "Peran", "NIP", "Kelas Binaan", "Email"],
      ["Nama Kepala Sekolah (Contoh)", "Kepala Sekolah", "", "", ""],
      ["Nama Guru BK (Contoh)", "Guru BK", "", "", ""],
      ["Nama Wali Kelas (Contoh)", "Wali Kelas", "", "7.1", ""],
    ]), "Guru");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ["Kolom", "Isi"], ["Nama Sekolah", ""], ["NPSN", ""], ["Jenjang", ""], ["Alamat", ""], ["Kota/Kabupaten", ""], ["Provinsi", ""],
      ["Tahun Ajaran", school.tahun_ajaran_aktif], ["Semester", school.semester_aktif],
    ]), "Sekolah");
    XLSX.writeFile(wb, "template-data-guru.xlsx");
  };
  const onFile = async (file: File) => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const grid = (n: string) => XLSX.utils.sheet_to_json<Cell[]>(wb.Sheets[n]!, { header: 1, raw: false, defval: null });
      const gName = wb.SheetNames.find((n) => /guru|pegawai|akun/i.test(n)) ?? wb.SheetNames[0]!;
      const sName = wb.SheetNames.find((n) => /sekolah/i.test(n));
      setRows(parseGuru(grid(gName)));
      setSekolah(sName ? parseSekolah(grid(sName)) : {});
      setHasil(null);
    } catch (e) { toast((e as Error).message, "error"); }
  };
  const valid = rows.filter((r) => r.role);
  const doImport = async () => {
    setBusy(true);
    const res = run((r) => r.importGuru(rows, sekolah, { buatBaru: mode === "demo", domainEmail: domain.trim() || (mode === "demo" ? "sekolah.test" : undefined) }));
    if (!res) return setBusy(false);
    const pesan: string[] = [];
    if (mode === "demo") for (const p of res.dibuat) await setPassword(p.email, "sibika123");
    const kred: Kredensial[] = [];
    for (const g of res.perluDibuat) {
      const r = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nama: g.nama, email: g.email, role: g.role, nip: g.nip, kelas_binaan: g.kelas_binaan || null }) });
      const j = (await r.json()) as { error?: string; email?: string; password?: string };
      if (r.ok) kred.push({ nama: g.nama, email: j.email!, password: j.password! }); else res.errors.push(`${g.nama}: ${j.error ?? "gagal membuat akun"}`);
    }
    pesan.push(`${res.dibuat.length + kred.length} akun baru, ${res.diperbarui} akun diperbarui.`);
    if (res.dibuat.length) pesan.push(`Akun baru (kata sandi awal sibika123): ${res.dibuat.map((p) => `${p.nama} → ${p.email}`).join("; ")}`);
    if (kred.length) pesan.push(`${kred.length} akun dibuat dengan kata sandi sementara (lihat tabel).`);
    if (res.sekolah) pesan.push("Profil sekolah diperbarui.");
    if (res.dilewati.length) pesan.push(`Dilewati (peran tidak dikenal SIBIKA): ${res.dilewati.join(", ")}`);
    if (res.errors.length) pesan.push(`Gagal: ${res.errors.join("; ")}`);
    setBusy(false);
    if (kred.length) { await reload(); onClose(); onKredensial({ list: kred, catatan: pesan }); return; }
    setHasil(pesan);
  };
  const kelasSiswa = new Set(db.students.map((s) => s.kelas));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Impor data guru dan sekolah" description="Lembar Guru: Nama, Peran (Kepala Sekolah / Guru BK / Wali Kelas / Admin), NIP, Kelas Binaan, Email. Lembar Sekolah (opsional): Nama Sekolah, Alamat, Kota/Kabupaten, Provinsi, dll. Akun yang sudah ada (email atau nama + peran sama) diperbarui." wide>
        <div className="space-y-3">
          {!hasil && <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={template}><Download /> Unduh template</Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Upload className="h-4 w-4" /> Pilih berkas .xlsx
              <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} /></label>
          </div>}
          {rows.length > 0 && !hasil && <>
            {rows.some((r) => r.role && !r.email) && <Field label="Domain email untuk masuk" hint={mode === "demo" ? "Untuk baris tanpa email, dibuat email nama.depan@domain ini sebagai nama pengguna masuk (mode demo)." : "Untuk baris tanpa email, dibuat nama.depan@domain ini sebagai nama pengguna masuk. Tidak ada email yang dikirim, jadi kotak suratnya tidak perlu ada. Contoh: smpn3sangadesa.sch.id"}><Input value={domain} onChange={(e) => setDomain(e.target.value)} /></Field>}
            <div className="max-h-[45vh] overflow-y-auto"><Table><THead><TR><TH>Nama</TH><TH>Peran</TH><TH>Kelas binaan</TH><TH>NIP</TH><TH>Email</TH></TR></THead><TBody>{rows.map((r) => (
              <TR key={r.baris} className={r.role ? "" : "opacity-50"}><TD className="font-medium">{r.nama}</TD><TD>{r.role ? ROLE_LABEL[r.role] : <span className="text-xs">dilewati ({r.peran || "-"})</span>}</TD>
                <TD>{r.kelas_binaan}{r.role === "wali_kelas" && r.kelas_binaan && !kelasSiswa.has(r.kelas_binaan) && <Badge variant="warning" className="ml-1">belum ada siswa</Badge>}</TD>
                <TD className="text-xs">{r.nip || "-"}</TD><TD className="text-xs">{r.email || (r.role ? (domain.trim() ? "dibuat otomatis" : <span className="text-destructive">wajib</span>) : "")}</TD></TR>))}</TBody></Table></div>
            {Object.keys(sekolah).length > 0 && <p className="text-xs text-muted-foreground">Profil sekolah yang akan diperbarui: {Object.entries(sekolah).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join(" · ")}</p>}
          </>}
          {hasil && <ul className="list-disc space-y-1 rounded-md border p-3 pl-6 text-sm">{hasil.map((h) => <li key={h}>{h}</li>)}</ul>}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>{hasil ? "Selesai" : "Batal"}</Button>{!hasil && (valid.length > 0 || Object.keys(sekolah).length > 0) && <Button disabled={busy} onClick={doImport}>Impor {valid.length} akun</Button>}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
