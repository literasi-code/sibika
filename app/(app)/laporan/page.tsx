"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { FileBarChart, Wand2, Save, Trash2, BadgeCheck, ShieldCheck } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { Report } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { useConfirm } from "@/components/ui/confirm";
import { DocActions } from "@/components/doc-view";
import { MonthlyBar } from "@/components/charts";
import { REPORT_TYPES, reportToDoc } from "@/lib/engine/report";
import { addDays, cn, fmtTanggal, rentangSemester, rentangTahunAjaran, startOfWeek, todayStr } from "@/lib/utils";

function preset(jenis: string, ta: string, sem: "Ganjil" | "Genap") {
  const t = todayStr();
  if (jenis === "harian") return { mulai: t, selesai: t };
  if (jenis === "bulanan") { const m = t.slice(0, 7); return { mulai: `${m}-01`, selesai: `${m}-${new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate()}` }; }
  if (jenis === "semester") return rentangSemester(ta, sem);
  if (jenis === "tahunan" || jenis === "evaluasi_program") return rentangTahunAjaran(ta);
  return { mulai: rentangTahunAjaran(ta).mulai, selesai: t };
}

function Inner() {
  const { user, db, run, school } = useData();
  const { students } = useScoped();
  const sp = useSearchParams();
  const confirm = useConfirm();
  const manage = !!user && can(user, "reports.manage");
  const [jenis, setJenis] = React.useState(sp.get("jenis") ?? "bulanan");
  const p0 = preset(jenis, school.tahun_ajaran_aktif, school.semester_aktif);
  const [mulai, setMulai] = React.useState(p0.mulai);
  const [selesai, setSelesai] = React.useState(p0.selesai);
  const [kelas, setKelas] = React.useState("");
  const [siswa, setSiswa] = React.useState(sp.get("siswa") ?? "");
  const [agregat, setAgregat] = React.useState(true);
  const [selId, setSelId] = React.useState<string | null>(sp.get("id"));
  const [draft, setDraft] = React.useState<Report | null>(null);
  const type = REPORT_TYPES.find((t) => t.value === jenis)!;
  React.useEffect(() => { const p = preset(jenis, school.tahun_ajaran_aktif, school.semester_aktif); setMulai(p.mulai); setSelesai(p.selesai); if (type.individual) setAgregat(false); }, [jenis, school, type.individual]);

  const visible = db.reports.filter((r) => manage || r.agregat).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const sel = visible.find((r) => r.id === selId) ?? null;
  React.useEffect(() => { setDraft(sel ? structuredClone(sel) : null); }, [sel]);
  if (!user || !can(user, "reports.view_aggregate")) return <Forbidden />;

  const generate = () => {
    if (type.individual && jenis === "kasus_individual" && !siswa) return run(() => { throw new Error("Pilih siswa untuk laporan kasus individual."); });
    const r = run((x) => x.generateReport({ jenis, mulai, selesai, kelas: kelas || undefined, student_id: siswa || undefined, agregat: type.individual ? false : agregat }), "Laporan dibuat dari data tersimpan. Tinjau sebelum disahkan.");
    if (r) setSelId(r.id);
  };
  const guruBk = db.profiles.find((p) => p.id === sel?.created_by) ?? user;
  const kelasList = [...new Set(db.students.map((s) => s.kelas))].sort();
  const dirty = draft && sel && JSON.stringify(draft) !== JSON.stringify(sel);
  const chartRows = draft?.bagian.find((b) => b.judul === "Analisis Kebutuhan")?.tabel?.baris.map((r) => ({ bulan: String(r[1]).slice(0, 14), jumlah: Number(r[3]) })) ?? [];

  return (
    <>
      <PageHeader title="Laporan BK" icon={FileBarChart} description={manage ? "Laporan otomatis dari data yang tersimpan, dengan preview A4 dan ekspor PDF, Word, Excel" : "Laporan agregat (tanpa identitas siswa dan catatan konseling pribadi)"} />
      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          {manage && (
            <Card><CardHeader><CardTitle className="text-base">Buat laporan</CardTitle></CardHeader><CardContent className="space-y-3">
              <Field label="Jenis laporan"><Select value={jenis} onChange={(e) => setJenis(e.target.value)}>{REPORT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select></Field>
              <div className="grid grid-cols-2 gap-2"><Field label="Dari"><Input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} /></Field><Field label="Sampai"><Input type="date" value={selesai} onChange={(e) => setSelesai(e.target.value)} /></Field></div>
              <div className="flex flex-wrap gap-1 text-xs">{[["Hari ini", todayStr(), todayStr()], ["Minggu ini", startOfWeek(todayStr()), addDays(startOfWeek(todayStr()), 6)], ["Semester", ...Object.values(rentangSemester(school.tahun_ajaran_aktif, school.semester_aktif))], ["Tahun ajaran", ...Object.values(rentangTahunAjaran(school.tahun_ajaran_aktif))]].map(([l, a, b]) => <button key={l} className="rounded border px-2 py-0.5 hover:bg-muted" onClick={() => { setMulai(a!); setSelesai(b!); }}>{l}</button>)}</div>
              <Field label="Kelas (opsional)"><Select value={kelas} onChange={(e) => setKelas(e.target.value)}><option value="">Semua kelas</option>{kelasList.map((k) => <option key={k}>{k}</option>)}</Select></Field>
              {type.individual && <Field label={jenis === "kasus_individual" ? "Siswa" : "Siswa (opsional)"}><Select value={siswa} onChange={(e) => setSiswa(e.target.value)}><option value="">— semua —</option>{students.map((s) => <option key={s.id} value={s.id}>{s.kelas} · {s.nama}</option>)}</Select></Field>}
              {type.individual ? <p className="text-xs text-amber-700 dark:text-amber-300">Laporan ini memuat data individual dan bersifat rahasia (tidak terlihat oleh kepala sekolah).</p> :
                <Checkbox checked={agregat} onChange={setAgregat} label="Laporan agregat untuk kepala sekolah (tanpa nama siswa dan isi konseling)" />}
              <Button className="w-full" onClick={generate}><Wand2 /> Buat laporan</Button>
            </CardContent></Card>
          )}
          <Card><CardHeader><CardTitle className="text-base">Laporan tersimpan</CardTitle></CardHeader><CardContent>
            {visible.length === 0 ? <Empty text="Belum ada laporan." /> : <ul className="max-h-[50vh] space-y-1 overflow-y-auto">{visible.map((r) => (
              <li key={r.id}><button onClick={() => setSelId(r.id)} className={cn("w-full rounded-md border p-2 text-left text-sm hover:bg-muted", sel?.id === r.id && "border-primary bg-secondary/40")}>
                <p className="line-clamp-2 font-medium">{r.judul}</p>
                <div className="mt-1 flex gap-1"><Badge variant={r.status === "disahkan" ? "accent" : "muted"}>{r.status}</Badge>{r.agregat ? <Badge variant="outline">agregat</Badge> : <Badge variant="warning">rahasia</Badge>}</div>
              </button></li>))}</ul>}
          </CardContent></Card>
        </div>

        {draft && sel ? (
          <Card><CardContent className="pt-4">
            <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div><h2 className="font-semibold">{draft.judul}</h2><p className="text-xs text-muted-foreground">Dibuat {fmtTanggal(sel.created_at)} · {sel.agregat ? <span className="inline-flex items-center gap-1"><ShieldCheck className="inline h-3 w-3" /> agregat</span> : "memuat data individual (rahasia)"}</p></div>
              <div className="flex flex-wrap gap-2">
                {manage && <Button size="sm" disabled={!dirty} onClick={() => run((x) => x.saveReport(draft), "Laporan disimpan.")}><Save /> Simpan</Button>}
                {manage && sel.status !== "disahkan" && <Button size="sm" variant="accent" onClick={() => run((x) => x.saveReport({ ...draft, status: "disahkan" }), "Laporan ditandai disahkan.")}><BadgeCheck /> Sahkan</Button>}
                {manage && <Button size="sm" variant="ghost" className="text-destructive" aria-label="Hapus" onClick={async () => { if (await confirm({ title: "Hapus laporan?", message: sel.judul })) { run((x) => x.deleteReport(sel.id), "Dihapus."); setSelId(null); } }}><Trash2 /></Button>}
              </div>
            </div>
            <div className="mb-4 flex flex-wrap gap-2 rounded-md border bg-muted/30 p-2"><DocActions compact label={draft.judul} getDoc={() => reportToDoc(draft, school, guruBk)} /></div>
            {chartRows.length > 0 && <div className="mb-4 rounded-md border p-3"><p className="mb-1 text-sm font-medium">Grafik permasalahan pada periode laporan</p><MonthlyBar data={chartRows} /></div>}
            <div className="space-y-4">{draft.bagian.map((b, i) => (
              <div key={i} className="rounded-md border p-3">
                <p className="mb-1 text-sm font-semibold">{i + 1}. {b.judul}</p>
                <Textarea readOnly={!manage} rows={Math.min(10, Math.max(2, b.isi.split("\n").length + 1))} value={b.isi} onChange={(e) => setDraft({ ...draft, bagian: draft.bagian.map((x, j) => (j === i ? { ...x, isi: e.target.value } : x)) })} />
                {b.tabel && <div className="mt-2 overflow-x-auto"><table className="w-full text-xs"><thead className="bg-muted/60"><tr>{b.tabel.kepala.map((h) => <th key={h} className="p-1.5 text-left">{h}</th>)}</tr></thead><tbody>{b.tabel.baris.map((r, j) => <tr key={j} className="border-t">{r.map((c, k) => <td key={k} className="p-1.5">{c}</td>)}</tr>)}</tbody></table></div>}
              </div>))}
              <div className="rounded-md border p-3 text-sm"><p className="font-semibold">{draft.bagian.length + 1}. Pengesahan</p><p className="text-muted-foreground">Kepala Sekolah dan Guru BK (otomatis pada dokumen).</p></div>
            </div>
          </CardContent></Card>
        ) : <Card><CardContent className="pt-5"><Empty text={manage ? "Buat laporan baru atau pilih laporan tersimpan." : "Pilih laporan tersimpan."} /></CardContent></Card>}
      </div>
    </>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
