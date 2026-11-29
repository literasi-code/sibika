"use client";
import * as React from "react";
import { BookOpen, Plus, Pencil, Trash2 } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { DailyJournal } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { DocActions } from "@/components/doc-view";
import type { Doc } from "@/lib/export/doc";
import { BULAN } from "@/lib/constants";
import { addDays, fmtHariTanggal, fmtTanggal, inRange, rentangSemester, rentangTahunAjaran, startOfWeek, todayStr } from "@/lib/utils";

type Periode = "hari" | "minggu" | "bulan" | "semester" | "tahun";

export default function JurnalPage() {
  const { user, db, run, school } = useData();
  const { caseIds } = useScoped();
  const confirm = useConfirm();
  const [periode, setPeriode] = React.useState<Periode>("bulan");
  const [tgl, setTgl] = React.useState(todayStr());
  const [sem, setSem] = React.useState<"Ganjil" | "Genap">(school.semester_aktif);
  const [edit, setEdit] = React.useState<Partial<DailyJournal> | null>(null);
  if (!user || !can(user, "journal.view")) return <Forbidden />;

  const range = (() => {
    if (periode === "hari") return { mulai: tgl, selesai: tgl, label: fmtHariTanggal(tgl) };
    if (periode === "minggu") { const m = startOfWeek(tgl); return { mulai: m, selesai: addDays(m, 6), label: `Minggu ${fmtTanggal(m)} – ${fmtTanggal(addDays(m, 6))}` }; }
    if (periode === "bulan") { const m = tgl.slice(0, 7); const last = new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate(); return { mulai: `${m}-01`, selesai: `${m}-${last}`, label: `${BULAN[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}` }; }
    if (periode === "semester") { const r = rentangSemester(school.tahun_ajaran_aktif, sem); return { ...r, label: `Semester ${sem} ${school.tahun_ajaran_aktif}` }; }
    const r = rentangTahunAjaran(school.tahun_ajaran_aktif); return { ...r, label: `Tahun ajaran ${school.tahun_ajaran_aktif}` };
  })();
  const list = db.daily_journals.filter((j) => inRange(j.tanggal, range.mulai, range.selesai) && (!j.case_id || caseIds.has(j.case_id))).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const me = db.profiles.find((p) => p.id === user.id)!;
  const doc = (): Doc => ({
    title: `Jurnal Harian Guru BK — ${range.label}`,
    kop: { sekolah: school.nama, alamat: `${school.alamat}, ${school.kota}` },
    blocks: [
      { type: "h1", text: `Jurnal Harian Guru BK\n${range.label}` },
      { type: "kv", rows: [["Nama guru BK", me.nama], ["NIP", me.nip || "-"], ["Tahun ajaran", school.tahun_ajaran_aktif]] },
      { type: "table", sheet: "Jurnal", head: ["No", "Hari dan tanggal", "Jenis kegiatan", "Sasaran kegiatan", "Topik/permasalahan", "Hasil kegiatan", "Tindak lanjut", "Keterangan"], rows: list.map((j, i) => [i + 1, fmtHariTanggal(j.tanggal), j.jenis_kegiatan, j.sasaran, j.topik, j.hasil, j.tindak_lanjut, j.keterangan]) },
      { type: "sign", tempat_tanggal: `${school.kota}, ${fmtTanggal(todayStr())}`, kiri: { jabatan: "Kepala Sekolah", nama: school.kepala_sekolah, nip: school.nip_kepala }, kanan: { jabatan: "Guru BK", nama: me.nama, nip: me.nip } },
    ],
  });

  return (
    <>
      <PageHeader title="Jurnal Harian BK" description="Disusun otomatis dari aktivitas yang tercatat (pencatatan kasus dan layanan terlaksana), ditambah entri manual." icon={BookOpen}
        actions={<><DocActions getDoc={doc} label="jurnal harian" compact /><Button size="sm" onClick={() => setEdit({ tanggal: todayStr() })}><Plus /> Entri manual</Button></>} />
      <Card><CardContent className="pt-4">
        <div className="mb-3 grid gap-2 sm:grid-cols-3">
          <Field label="Filter periode"><Select value={periode} onChange={(e) => setPeriode(e.target.value as Periode)}><option value="hari">Hari</option><option value="minggu">Minggu</option><option value="bulan">Bulan</option><option value="semester">Semester</option><option value="tahun">Tahun ajaran</option></Select></Field>
          {periode === "semester" ? <Field label="Semester"><Select value={sem} onChange={(e) => setSem(e.target.value as "Ganjil")}><option>Ganjil</option><option>Genap</option></Select></Field> :
            periode !== "tahun" && <Field label={periode === "bulan" ? "Bulan" : "Tanggal"}>{periode === "bulan" ? <Input type="month" value={tgl.slice(0, 7)} onChange={(e) => setTgl(`${e.target.value}-01`)} /> : <Input type="date" value={tgl} onChange={(e) => setTgl(e.target.value)} />}</Field>}
          <div className="flex items-end text-sm text-muted-foreground">{range.label} · {list.length} kegiatan</div>
        </div>
        {list.length === 0 ? <Empty text="Tidak ada kegiatan pada periode ini." /> : (
          <Table><THead><TR><TH>No</TH><TH>Hari, tanggal</TH><TH>Jenis kegiatan</TH><TH>Sasaran</TH><TH className="hidden md:table-cell">Topik/permasalahan</TH><TH className="hidden lg:table-cell">Hasil</TH><TH className="hidden lg:table-cell">Tindak lanjut</TH><TH>Ket.</TH><TH /></TR></THead>
            <TBody>{list.map((j, i) => (
              <TR key={j.id}><TD>{i + 1}</TD><TD className="whitespace-nowrap text-xs">{fmtHariTanggal(j.tanggal)}</TD><TD>{j.jenis_kegiatan}</TD><TD className="text-xs">{j.sasaran}</TD><TD className="hidden text-xs md:table-cell">{j.topik}</TD><TD className="hidden text-xs lg:table-cell">{j.hasil}</TD><TD className="hidden text-xs lg:table-cell">{j.tindak_lanjut}</TD>
                <TD><Badge variant={j.sumber === "otomatis" ? "default" : "muted"}>{j.sumber}</Badge></TD>
                <TD>{j.sumber === "manual" && <div className="flex"><Button size="icon" variant="ghost" onClick={() => setEdit(j)} aria-label="Edit"><Pencil /></Button><Button size="icon" variant="ghost" className="text-destructive" aria-label="Hapus" onClick={async () => (await confirm({ title: "Hapus entri jurnal?", message: j.jenis_kegiatan })) && run((r) => r.deleteJournal(j.id), "Dihapus.")}><Trash2 /></Button></div>}</TD></TR>))}</TBody></Table>)}
      </CardContent></Card>
      {edit && <JournalForm initial={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function JournalForm({ initial, onClose }: { initial: Partial<DailyJournal>; onClose: () => void }) {
  const { run } = useData();
  const [f, setF] = React.useState(initial);
  const tx = (k: keyof DailyJournal) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Entri jurnal manual" description="Untuk kegiatan yang tidak tercatat melalui modul lain (rapat, koordinasi, pengembangan diri).">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tanggal" required><Input type="date" value={f.tanggal ?? ""} onChange={tx("tanggal")} /></Field>
          <Field label="Jenis kegiatan" required><Input value={f.jenis_kegiatan ?? ""} onChange={tx("jenis_kegiatan")} /></Field>
          <Field label="Sasaran kegiatan"><Input value={f.sasaran ?? ""} onChange={tx("sasaran")} /></Field>
          <Field label="Topik/permasalahan"><Input value={f.topik ?? ""} onChange={tx("topik")} /></Field>
          <Field label="Hasil kegiatan" className="sm:col-span-2"><Textarea value={f.hasil ?? ""} onChange={tx("hasil")} /></Field>
          <Field label="Tindak lanjut"><Input value={f.tindak_lanjut ?? ""} onChange={tx("tindak_lanjut")} /></Field>
          <Field label="Keterangan"><Input value={f.keterangan ?? ""} onChange={tx("keterangan")} /></Field>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={() => { if (run((r) => r.saveJournal(f), "Jurnal disimpan.") !== undefined) onClose(); }}>Simpan</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
