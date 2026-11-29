"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Save, FileText, BadgeCheck } from "lucide-react";
import { useData } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { RPLDocument } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DocActions } from "@/components/doc-view";
import { RPL_LAMPIRAN_LABELS, RPL_SECTION_LABELS } from "@/lib/engine/rpl";
import { rplToDoc } from "@/lib/engine/report";

export default function RPLEditor() {
  const { id } = useParams<{ id: string }>();
  const { user, db, run, school } = useData();
  const doc = db.rpl_documents.find((r) => r.id === id);
  const [d, setD] = React.useState<RPLDocument | null>(null);
  React.useEffect(() => { if (doc) setD(structuredClone(doc)); }, [doc]);
  if (!user || !can(user, "rpl.view")) return <Forbidden />;
  if (!doc || !d) return <Empty text="RPL tidak ditemukan." />;
  const ro = !can(user, "rpl.manage");
  const dirty = JSON.stringify(d) !== JSON.stringify(doc);
  const author = db.profiles.find((p) => p.id === doc.created_by) ?? user;
  const save = (extra?: Partial<RPLDocument>) => run((r) => r.saveRPL({ ...d, ...extra }), "RPL disimpan.");
  const c = d.case_id ? db.cases.find((x) => x.id === d.case_id) : null;
  return (
    <>
      <Link href="/rpl" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"><ArrowLeft className="h-4 w-4" /> Daftar RPL</Link>
      <PageHeader title="Editor RPL" icon={FileText} description={c ? `Terhubung dengan kasus ${c.nomor_kasus}` : d.program_id ? "Terhubung dengan program BK" : "RPL mandiri"}
        actions={<>
          {!ro && <Button onClick={() => save()} disabled={!dirty}><Save /> Simpan</Button>}
          {!ro && d.status === "draf" && <Button variant="accent" onClick={() => save({ status: "final" })}><BadgeCheck /> Tandai final</Button>}
          <DocActions label={d.judul} excel={false} getDoc={() => rplToDoc(d, school, author)} />
        </>} />
      <Card><CardContent className="pt-4">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Judul RPL" className="min-w-[280px] flex-1"><Input readOnly={ro} value={d.judul} onChange={(e) => setD({ ...d, judul: e.target.value })} /></Field>
          <Badge variant={d.status === "final" ? "accent" : "muted"}>{d.status}</Badge>
          {dirty && <span className="text-xs text-amber-600">Ada perubahan yang belum disimpan</span>}
        </div>
        <Tabs defaultValue="rpl">
          <TabsList><TabsTrigger value="rpl">Komponen RPL (1–22)</TabsTrigger><TabsTrigger value="lampiran">Lampiran (7)</TabsTrigger></TabsList>
          <TabsContent value="rpl">
            <div className="grid gap-3 lg:grid-cols-2">
              {RPL_SECTION_LABELS.map((l) => (
                <Field key={l.key} label={l.label} className={l.multiline ? "lg:col-span-2" : ""}>
                  {l.multiline ? <Textarea readOnly={ro} rows={Math.min(10, Math.max(3, d.sections[l.key].split("\n").length + 1))} value={d.sections[l.key]} onChange={(e) => setD({ ...d, sections: { ...d.sections, [l.key]: e.target.value } })} />
                    : <Input readOnly={ro} value={d.sections[l.key]} onChange={(e) => setD({ ...d, sections: { ...d.sections, [l.key]: e.target.value } })} />}
                </Field>))}
              <div className="rounded-md border p-3 text-sm lg:col-span-2"><p className="font-medium">22. Kolom tanda tangan</p><p className="text-muted-foreground">Otomatis: Kepala Sekolah ({school.kepala_sekolah}) dan Guru BK ({author.nama}). Ubah identitas di Pengaturan.</p></div>
            </div>
          </TabsContent>
          <TabsContent value="lampiran">
            <p className="mb-3 text-xs text-muted-foreground">Baris berformat <code>| kolom | kolom |</code> akan menjadi tabel pada dokumen cetak/Word/PDF.</p>
            <div className="grid gap-3">{RPL_LAMPIRAN_LABELS.map((l) => (
              <Field key={l.key} label={l.label}><Textarea readOnly={ro} rows={8} className="font-mono text-xs" value={d.lampiran[l.key]} onChange={(e) => setD({ ...d, lampiran: { ...d.lampiran, [l.key]: e.target.value } })} /></Field>))}</div>
          </TabsContent>
        </Tabs>
      </CardContent></Card>
    </>
  );
}
