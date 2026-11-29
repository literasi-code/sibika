"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Wand2, Trash2 } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { JenisRPL } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { BIDANG, JENIS_RPL, KATEGORI, KOMPONEN } from "@/lib/constants";
import { fmtTanggal } from "@/lib/utils";

export default function RPLList() {
  const { user, db, run } = useData();
  const confirm = useConfirm();
  const [gen, setGen] = React.useState(false);
  const [jenis, setJenis] = React.useState("");
  if (!user || !can(user, "rpl.view")) return <Forbidden />;
  const list = db.rpl_documents.filter((r) => !jenis || r.jenis === jenis).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return (
    <>
      <PageHeader title="Generator RPL" description="Rencana Pelaksanaan Layanan disusun dari kasus, rekomendasi yang disetujui, atau program BK, lalu dapat diedit per bagian" icon={FileText}
        actions={can(user, "rpl.manage") && <Button onClick={() => setGen(true)}><Wand2 /> Buat RPL baru</Button>} />
      <Card><CardContent className="pt-4">
        <Select className="mb-3 sm:w-64" value={jenis} onChange={(e) => setJenis(e.target.value)}><option value="">Semua jenis RPL</option>{JENIS_RPL.map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}</Select>
        {list.length === 0 ? <Empty text="Belum ada RPL." /> : <Table><THead><TR><TH>Judul</TH><TH className="hidden md:table-cell">Sumber</TH><TH className="hidden md:table-cell">Diperbarui</TH><TH>Status</TH><TH /></TR></THead><TBody>{list.map((r) => (
          <TR key={r.id}><TD><Link href={`/rpl/${r.id}`} className="font-medium text-primary hover:underline">{r.judul}</Link></TD>
            <TD className="hidden text-xs md:table-cell">{r.case_id ? "Kasus & rekomendasi" : r.program_id ? "Program BK" : "Manual/generator"}</TD>
            <TD className="hidden md:table-cell">{fmtTanggal(r.updated_at)}</TD><TD><Badge variant={r.status === "final" ? "accent" : "muted"}>{r.status}</Badge></TD>
            <TD className="text-right">{can(user, "rpl.manage") && <Button size="icon" variant="ghost" className="text-destructive" aria-label="Hapus" onClick={async () => (await confirm({ title: "Hapus RPL?", message: r.judul })) && run((x) => x.deleteRPL(r.id), "RPL dihapus.")}><Trash2 /></Button>}</TD></TR>))}</TBody></Table>}
      </CardContent></Card>
      {gen && <GenDialog onClose={() => setGen(false)} />}
    </>
  );
}

function GenDialog({ onClose }: { onClose: () => void }) {
  const { run, db } = useData();
  const { caseIds } = useScoped();
  const router = useRouter();
  const [sumber, setSumber] = React.useState<"manual" | "rekomendasi" | "program">("manual");
  const [jenis, setJenis] = React.useState<JenisRPL>("klasikal");
  const [kategori, setKategori] = React.useState("Manajemen emosi");
  const [bidang, setBidang] = React.useState<(typeof BIDANG)[number]>("Pribadi");
  const [komponen, setKomponen] = React.useState<(typeof KOMPONEN)[number]>("Layanan Dasar");
  const [topik, setTopik] = React.useState("");
  const [sasaran, setSasaran] = React.useState("");
  const [recId, setRecId] = React.useState("");
  const [progKey, setProgKey] = React.useState("");
  const recs = db.service_recommendations.filter((r) => r.status === "disetujui" && caseIds.has(r.case_id));
  const progs = [...db.annual_programs, ...db.semester_programs];
  const go = () => {
    const doc = run((r) => {
      if (sumber === "rekomendasi") return r.createRPLFromRecommendation(recId, jenis);
      if (sumber === "program") {
        const [pid, iid] = progKey.split("|");
        const p = progs.find((x) => x.id === pid)!; const it = p.items.find((x) => x.id === iid)!;
        return r.createRPL({ jenis, program_id: p.id, program_item: it, bidang: it.bidang, komponen: it.komponen, topik: it.topik, sasaran: it.sasaran });
      }
      return r.createRPL({ jenis, kategori, bidang, komponen, topik: topik || undefined, sasaran: sasaran || undefined });
    }, "RPL dibuat. Silakan tinjau dan sesuaikan.");
    if (doc) router.push(`/rpl/${doc.id}`);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Buat RPL" description="Pilih sumber data. Semua bagian dapat diedit setelah dibuat.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Sumber" className="sm:col-span-2"><Select value={sumber} onChange={(e) => setSumber(e.target.value as typeof sumber)}><option value="manual">Topik/kebutuhan (manual)</option><option value="rekomendasi">Rekomendasi kasus yang disetujui</option><option value="program">Kegiatan dalam program BK</option></Select></Field>
          <Field label="Jenis RPL" className="sm:col-span-2"><Select value={jenis} onChange={(e) => setJenis(e.target.value as JenisRPL)}>{JENIS_RPL.map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}</Select></Field>
          {sumber === "rekomendasi" && <Field label="Rekomendasi" className="sm:col-span-2"><Select value={recId} onChange={(e) => setRecId(e.target.value)}><option value="">— pilih —</option>{recs.map((r) => { const c = db.cases.find((x) => x.id === r.case_id); return <option key={r.id} value={r.id}>{c?.nomor_kasus} · {c?.kategori} · {r.jenis_terpilih}</option>; })}</Select></Field>}
          {sumber === "program" && <Field label="Kegiatan program" className="sm:col-span-2"><Select value={progKey} onChange={(e) => setProgKey(e.target.value)}><option value="">— pilih —</option>{progs.map((p) => <optgroup key={p.id} label={p.judul}>{p.items.map((i) => <option key={i.id} value={`${p.id}|${i.id}`}>{i.topik} · {i.strategi}</option>)}</optgroup>)}</Select></Field>}
          {sumber === "manual" && <>
            <Field label="Kebutuhan/kategori"><Select value={kategori} onChange={(e) => { setKategori(e.target.value); setBidang(KATEGORI.find((k) => k.nama === e.target.value)!.bidang); }}>{KATEGORI.map((k) => <option key={k.nama}>{k.nama}</option>)}</Select></Field>
            <Field label="Bidang"><Select value={bidang} onChange={(e) => setBidang(e.target.value as typeof bidang)}>{BIDANG.map((b) => <option key={b}>{b}</option>)}</Select></Field>
            <Field label="Komponen" className="sm:col-span-2"><Select value={komponen} onChange={(e) => setKomponen(e.target.value as typeof komponen)}>{KOMPONEN.map((b) => <option key={b}>{b}</option>)}</Select></Field>
            <Field label="Topik (opsional)"><Input value={topik} onChange={(e) => setTopik(e.target.value)} /></Field>
            <Field label="Sasaran (opsional)"><Input value={sasaran} onChange={(e) => setSasaran(e.target.value)} placeholder="mis. Siswa kelas X-1" /></Field>
          </>}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={go} disabled={(sumber === "rekomendasi" && !recId) || (sumber === "program" && !progKey)}><Wand2 /> Buat RPL</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
