"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { CalendarRange, Wand2, Save, Send, BadgeCheck, Undo2, Trash2, Plus, CalendarPlus, Lock } from "lucide-react";
import { useData } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { JenisProgram, Program, ProgramBagian, ProgramItem } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { DocActions } from "@/components/doc-view";
import { programToDoc } from "@/lib/engine/report";
import { tanggalDariWaktu } from "@/lib/engine/program";
import { BIDANG, BULAN, JENIS_PROGRAM, KOMPONEN } from "@/lib/constants";
import { cn, fmtTanggal, todayStr, uid } from "@/lib/utils";

const BAGIAN: { key: keyof ProgramBagian; label: string }[] = [
  { key: "rasional", label: "1. Rasional" },
  { key: "dasar_hukum", label: "2. Dasar hukum (satu per baris, dapat dikonfigurasi)" },
  { key: "visi", label: "3a. Visi" },
  { key: "misi", label: "3b. Misi" },
  { key: "deskripsi_kebutuhan", label: "4. Deskripsi kebutuhan" },
  { key: "tujuan", label: "5. Tujuan program" },
  { key: "komponen", label: "6. Komponen program" },
  { key: "bidang", label: "7. Bidang layanan" },
  { key: "rencana_operasional", label: "8. Rencana operasional (action plan)" },
  { key: "pengembangan_tema", label: "9. Pengembangan tema layanan" },
  { key: "jadwal", label: "10. Jadwal kegiatan" },
  { key: "sarana", label: "11. Sarana dan prasarana" },
  { key: "evaluasi", label: "12. Evaluasi, pelaporan, dan tindak lanjut" },
  { key: "anggaran", label: "13. Anggaran (jika diperlukan)" },
];

const COLS: { key: keyof ProgramItem; label: string; w: string }[] = [
  { key: "kebutuhan", label: "Identifikasi kebutuhan", w: "min-w-[180px]" },
  { key: "tujuan", label: "Tujuan", w: "min-w-[200px]" },
  { key: "topik", label: "Topik layanan", w: "min-w-[160px]" },
  { key: "strategi", label: "Strategi layanan", w: "min-w-[150px]" },
  { key: "sasaran", label: "Sasaran", w: "min-w-[130px]" },
  { key: "waktu", label: "Waktu pelaksanaan", w: "min-w-[120px]" },
  { key: "indikator", label: "Indikator keberhasilan", w: "min-w-[180px]" },
  { key: "evaluasi", label: "Evaluasi", w: "min-w-[160px]" },
];

export function ProgramPage({ kind }: { kind: "annual" | "semester" }) {
  const { user, db, run, school } = useData();
  const sp = useSearchParams();
  const confirm = useConfirm();
  const table = kind === "annual" ? "annual_programs" : "semester_programs";
  const jenisOpts = JENIS_PROGRAM.filter((j) => j.tabel === table);
  const programs = (db[table] as Program[]).slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  const [selId, setSelId] = React.useState<string | null>(sp.get("id"));
  const [draft, setDraft] = React.useState<Program | null>(null);
  const [gen, setGen] = React.useState(sp.get("generate") === "1");
  const sel = programs.find((p) => p.id === selId) ?? programs[0];
  React.useEffect(() => { setDraft(sel ? structuredClone(sel) : null); }, [sel]);

  if (!user || !can(user, "programs.view")) return <Forbidden />;
  const manage = can(user, "programs.manage");
  const approve = can(user, "programs.approve");
  const dirty = draft && sel && JSON.stringify(draft) !== JSON.stringify(sel);
  const ro = !manage;
  const guruBk = db.profiles.find((p) => p.id === draft?.created_by) ?? user;
  const setB = (k: keyof ProgramBagian, v: string) => draft && setDraft({ ...draft, bagian: { ...draft.bagian, [k]: k === "dasar_hukum" ? v.split("\n") : v } });
  const setItem = (id: string, k: keyof ProgramItem, v: string) => draft && setDraft({ ...draft, items: draft.items.map((i) => (i.id === id ? { ...i, [k]: v } : i)) });

  const save = () => draft && run((r) => r.saveProgram({ ...draft, bagian: { ...draft.bagian, dasar_hukum: draft.bagian.dasar_hukum.filter((x) => x.trim()) } }), sel?.status === "disahkan" ? "Disimpan. Program kembali menjadi draf dan perlu disahkan ulang." : "Program disimpan.");
  const schedule = (it: ProgramItem) => {
    const t = tanggalDariWaktu(it.waktu, draft!.tahun_ajaran) ?? todayStr();
    run((r) => r.scheduleProgramItem(draft!, it, t), `Dijadwalkan ke kalender pada ${fmtTanggal(t)}.`);
  };

  return (
    <>
      <PageHeader title={kind === "annual" ? "Program Tahunan" : "Program Semester"} icon={CalendarRange}
        description={kind === "annual" ? "Program tahunan, program pencegahan, pengembangan siswa, dan program berdasarkan kebutuhan kelas" : "Program semester, bulanan, dan mingguan"}
        actions={manage && <Button onClick={() => setGen(true)}><Wand2 /> Buat dengan generator</Button>} />
      <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
        <Card><CardContent className="pt-4">
          {programs.length === 0 ? <Empty text="Belum ada program." /> : <ul className="space-y-1">{programs.map((p) => (
            <li key={p.id}><button onClick={() => { if (dirty && !window.confirm("Perubahan belum disimpan. Lanjutkan?")) return; setSelId(p.id); }} className={cn("w-full rounded-md border p-2 text-left text-sm hover:bg-muted", sel?.id === p.id && "border-primary bg-secondary/40")}>
              <p className="line-clamp-2 font-medium">{p.judul}</p>
              <div className="mt-1 flex items-center gap-1"><Badge variant={p.status === "disahkan" ? "accent" : p.status === "diajukan" ? "warning" : "muted"}>{p.status}</Badge><span className="text-xs text-muted-foreground">{p.items.length} kegiatan</span></div>
            </button></li>))}</ul>}
        </CardContent></Card>

        {draft && sel ? (
          <Card><CardContent className="pt-4">
            <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                {ro ? <h2 className="font-semibold">{draft.judul}</h2> : <Input value={draft.judul} onChange={(e) => setDraft({ ...draft, judul: e.target.value })} className="font-semibold" aria-label="Judul program" />}
                <p className="mt-1 text-xs text-muted-foreground">Status: <b>{sel.status}</b>{sel.disahkan_at && ` · disahkan ${fmtTanggal(sel.disahkan_at)} oleh ${db.profiles.find((p) => p.id === sel.disahkan_oleh)?.nama ?? "-"}`}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {manage && <Button size="sm" onClick={save} disabled={!dirty}><Save /> Simpan</Button>}
                {manage && sel.status === "draf" && <Button size="sm" variant="outline" disabled={!!dirty} onClick={() => run((r) => r.submitProgram(sel), "Diajukan ke kepala sekolah.")}><Send /> Ajukan pengesahan</Button>}
                {approve && sel.status === "diajukan" && <><Button size="sm" variant="accent" onClick={() => run((r) => r.approveProgram(sel), "Program disahkan.")}><BadgeCheck /> Sahkan</Button><Button size="sm" variant="outline" onClick={() => run((r) => r.returnProgram(sel), "Dikembalikan untuk revisi.")}><Undo2 /> Kembalikan</Button></>}
                {manage && <Button size="sm" variant="ghost" className="text-destructive" aria-label="Hapus program" onClick={async () => { if (await confirm({ title: "Hapus program?", message: sel.judul })) { run((r) => r.deleteProgram(sel), "Program dihapus."); setSelId(null); } }}><Trash2 /></Button>}
              </div>
            </div>
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border bg-muted/30 p-2">
              <span className="text-xs text-muted-foreground">Dokumen:</span>
              {sel.status === "disahkan" ? <DocActions compact label={sel.judul} getDoc={() => programToDoc(sel, school, guruBk)} /> :
                <><DocActions compact excel={false} label={`${sel.judul} (draf)`} getDoc={() => programToDoc({ ...sel, judul: `[DRAF] ${sel.judul}` }, school, guruBk)} /><span className="flex items-center gap-1 text-xs text-muted-foreground"><Lock className="h-3 w-3" /> Ekspor resmi dan Excel tersedia setelah disahkan.</span></>}
            </div>
            <Tabs defaultValue="tabel">
              <TabsList><TabsTrigger value="tabel">Tabel program ({draft.items.length})</TabsTrigger><TabsTrigger value="struktur">Struktur dokumen</TabsTrigger></TabsList>
              <TabsContent value="tabel">
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/60"><tr><th className="p-2 text-left">No</th><th className="p-2 text-left">Bidang</th><th className="p-2 text-left">Komponen</th>{COLS.map((c) => <th key={c.key} className={cn("p-2 text-left", c.w)}>{c.label}</th>)}<th className="p-2" /></tr></thead>
                    <tbody>{draft.items.map((it, i) => (
                      <tr key={it.id} className="border-t align-top">
                        <td className="p-2">{i + 1}</td>
                        <td className="p-1"><Select disabled={ro} className="h-8 w-24 text-xs" value={it.bidang} onChange={(e) => setItem(it.id, "bidang", e.target.value)}>{BIDANG.map((b) => <option key={b}>{b}</option>)}</Select></td>
                        <td className="p-1"><Select disabled={ro} className="h-8 w-36 text-xs" value={it.komponen} onChange={(e) => setItem(it.id, "komponen", e.target.value)}>{KOMPONEN.map((b) => <option key={b}>{b}</option>)}</Select></td>
                        {COLS.map((c) => <td key={c.key} className="p-1"><textarea readOnly={ro} className="min-h-[56px] w-full resize-y rounded border border-transparent bg-transparent p-1 hover:border-input focus:border-input focus:outline-none" value={it[c.key] as string} onChange={(e) => setItem(it.id, c.key, e.target.value)} /></td>)}
                        <td className="p-1">{!ro && <div className="flex flex-col"><Button size="icon" variant="ghost" title="Jadwalkan ke kalender" aria-label="Jadwalkan" onClick={() => schedule(it)}><CalendarPlus /></Button><Button size="icon" variant="ghost" className="text-destructive" aria-label="Hapus baris" onClick={() => setDraft({ ...draft, items: draft.items.filter((x) => x.id !== it.id) })}><Trash2 /></Button></div>}</td>
                      </tr>))}</tbody>
                  </table>
                </div>
                {!ro && <Button size="sm" variant="outline" className="mt-2" onClick={() => setDraft({ ...draft, items: [...draft.items, { id: uid(), bidang: "Pribadi", komponen: "Layanan Dasar", kebutuhan: "", tujuan: "", topik: "", strategi: "", sasaran: "", waktu: "", indikator: "", evaluasi: "" }] })}><Plus /> Tambah baris</Button>}
              </TabsContent>
              <TabsContent value="struktur">
                <div className="grid gap-3 lg:grid-cols-2">{BAGIAN.map((b) => (
                  <Field key={b.key} label={b.label} className={b.key === "rasional" || b.key === "deskripsi_kebutuhan" ? "lg:col-span-2" : ""}>
                    <Textarea readOnly={ro} rows={b.key === "deskripsi_kebutuhan" || b.key === "dasar_hukum" ? 6 : 3} value={b.key === "dasar_hukum" ? draft.bagian.dasar_hukum.join("\n") : (draft.bagian[b.key] as string)} onChange={(e) => setB(b.key, e.target.value)} />
                  </Field>))}</div>
              </TabsContent>
            </Tabs>
          </CardContent></Card>
        ) : <Card><CardContent className="pt-5"><Empty text="Pilih atau buat program." /></CardContent></Card>}
      </div>
      {gen && <GeneratorDialog jenisOpts={jenisOpts.map((j) => j.value)} onClose={() => setGen(false)} onDone={(p) => { setSelId(p.id); setGen(false); }} />}
    </>
  );
}

function GeneratorDialog({ jenisOpts, onClose, onDone }: { jenisOpts: JenisProgram[]; onClose: () => void; onDone: (p: Program) => void }) {
  const { run, school, db } = useData();
  const [jenis, setJenis] = React.useState<JenisProgram>(jenisOpts[0]!);
  const [ta, setTa] = React.useState(school.tahun_ajaran_aktif);
  const [sem, setSem] = React.useState<"Ganjil" | "Genap">(school.semester_aktif);
  const [bulan, setBulan] = React.useState(BULAN[new Date().getMonth()]!);
  const [minggu, setMinggu] = React.useState("1");
  const [kelas, setKelas] = React.useState("");
  const kelasList = [...new Set(db.students.map((s) => s.kelas))].sort();
  const go = () => {
    const periode = jenis === "bulanan" ? bulan : jenis === "mingguan" ? `Minggu ke-${minggu} ${bulan}` : undefined;
    const p = run((r) => r.generateProgram({ jenis, tahun_ajaran: ta, semester: sem, periode, sasaran_kelas: jenis === "kelas" ? kelas : undefined }), "Draf program dibuat dari data kasus dan asesmen. Silakan tinjau dan edit.");
    if (p) onDone(p);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Generator Program BK" description="Sistem menganalisis kumpulan data kasus dan asesmen kebutuhan untuk menyusun rancangan program. Hasilnya draf yang dapat diedit sebelum disahkan.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Jenis program" className="sm:col-span-2"><Select value={jenis} onChange={(e) => setJenis(e.target.value as JenisProgram)}>{jenisOpts.map((j) => <option key={j} value={j}>{JENIS_PROGRAM.find((x) => x.value === j)!.label}</option>)}</Select></Field>
          <Field label="Tahun ajaran"><Input value={ta} onChange={(e) => setTa(e.target.value)} pattern="\d{4}/\d{4}" /></Field>
          {["semester", "bulanan", "mingguan"].includes(jenis) && <Field label="Semester"><Select value={sem} onChange={(e) => setSem(e.target.value as "Ganjil")}><option>Ganjil</option><option>Genap</option></Select></Field>}
          {(jenis === "bulanan" || jenis === "mingguan") && <Field label="Bulan"><Select value={bulan} onChange={(e) => setBulan(e.target.value)}>{BULAN.map((b) => <option key={b}>{b}</option>)}</Select></Field>}
          {jenis === "mingguan" && <Field label="Minggu ke-"><Select value={minggu} onChange={(e) => setMinggu(e.target.value)}>{["1", "2", "3", "4", "5"].map((b) => <option key={b}>{b}</option>)}</Select></Field>}
          {jenis === "kelas" && <Field label="Kelas sasaran"><Select value={kelas} onChange={(e) => setKelas(e.target.value)}><option value="">— pilih —</option>{kelasList.map((k) => <option key={k}>{k}</option>)}</Select></Field>}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={go} disabled={jenis === "kelas" && !kelas}><Wand2 /> Buat draf</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
