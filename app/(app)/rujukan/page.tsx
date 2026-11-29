"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Send, Check, X } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { Bidang } from "@/lib/data/types";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { BIDANG } from "@/lib/constants";
import { fmtTanggal } from "@/lib/utils";

function Inner() {
  const { user, db, run } = useData();
  const { students, followUps } = useScoped();
  const sp = useSearchParams();
  const [f, setF] = React.useState({ student_id: sp.get("siswa") ?? "", alasan: "", bidang: "Pribadi" as Bidang });
  const [tanggapan, setTanggapan] = React.useState<Record<string, string>>({});
  if (!user || !(can(user, "referrals.create") || can(user, "referrals.manage"))) return <Forbidden />;
  const isWali = can(user, "referrals.create");
  const list = db.referrals.filter((r) => !isWali || r.dari_user_id === user.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const nama = (id: string) => db.students.find((s) => s.id === id)?.nama ?? "-";
  const from = (id: string) => db.profiles.find((p) => p.id === id)?.nama ?? "-";
  return (
    <>
      <PageHeader title="Rujukan Wali Kelas" icon={Send} description={isWali ? "Kirim rujukan siswa ke guru BK dan lihat informasi tindak lanjut yang dibagikan" : "Tinjau rujukan dari wali kelas; rujukan yang diterima otomatis menjadi kasus baru"} />
      {isWali && (
        <div className="mb-4 grid gap-4 lg:grid-cols-2">
          <Card><CardHeader><CardTitle className="text-base">Kirim rujukan</CardTitle><CardDescription>Tuliskan hal yang diamati secara faktual. Guru BK akan menindaklanjuti sesuai kewenangan.</CardDescription></CardHeader><CardContent className="space-y-3">
            <Field label="Siswa" required><Select value={f.student_id} onChange={(e) => setF({ ...f, student_id: e.target.value })}><option value="">— pilih siswa kelas {user.kelas_binaan} —</option>{students.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}</Select></Field>
            <Field label="Bidang"><Select value={f.bidang} onChange={(e) => setF({ ...f, bidang: e.target.value as Bidang })}>{BIDANG.map((b) => <option key={b}>{b}</option>)}</Select></Field>
            <Field label="Alasan rujukan" required><Textarea value={f.alasan} onChange={(e) => setF({ ...f, alasan: e.target.value })} /></Field>
            <Button onClick={() => { if (run((r) => r.createReferral(f), "Rujukan terkirim ke guru BK.")) setF({ ...f, alasan: "", student_id: "" }); }}><Send /> Kirim rujukan</Button>
          </CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Tindak lanjut yang dibagikan</CardTitle><CardDescription>Hanya jadwal yang diizinkan guru BK; isi konseling tetap rahasia.</CardDescription></CardHeader><CardContent>
            {followUps.length === 0 ? <Empty text="Belum ada informasi tindak lanjut." /> : <ul className="divide-y">{followUps.map((x) => <li key={x.id} className="py-2 text-sm"><span className="font-medium">{nama(x.student_id!)}</span> — {x.jenis}<span className="block text-xs text-muted-foreground">{fmtTanggal(x.tanggal)} · {x.status} · PJ: {x.penanggung_jawab}</span></li>)}</ul>}
          </CardContent></Card>
        </div>
      )}
      <Card><CardHeader><CardTitle className="text-base">{isWali ? "Rujukan saya" : "Daftar rujukan"}</CardTitle></CardHeader><CardContent>
        {list.length === 0 ? <Empty text="Belum ada rujukan." /> : <Table><THead><TR><TH>Tanggal</TH><TH>Siswa</TH>{!isWali && <TH>Dari</TH>}<TH>Alasan</TH><TH>Status</TH><TH /></TR></THead><TBody>{list.map((r) => (
          <TR key={r.id}><TD className="whitespace-nowrap">{fmtTanggal(r.tanggal)}</TD><TD>{nama(r.student_id)}</TD>{!isWali && <TD className="text-xs">{from(r.dari_user_id)}</TD>}<TD className="max-w-xs text-xs">{r.alasan}{r.tanggapan && <span className="block text-muted-foreground">Tanggapan: {r.tanggapan}</span>}</TD>
            <TD><Badge variant={r.status === "diterima" ? "accent" : r.status === "ditolak" ? "destructive" : "warning"}>{r.status}</Badge></TD>
            <TD>{!isWali && r.status === "menunggu" ? <div className="flex min-w-[260px] gap-1"><Input placeholder="Tanggapan" value={tanggapan[r.id] ?? ""} onChange={(e) => setTanggapan({ ...tanggapan, [r.id]: e.target.value })} /><Button size="icon" variant="accent" aria-label="Terima" onClick={() => run((x) => x.respondReferral(r.id, true, tanggapan[r.id] ?? "Diterima"), "Rujukan diterima dan dicatat sebagai kasus baru.")}><Check /></Button><Button size="icon" variant="outline" aria-label="Tolak" onClick={() => run((x) => x.respondReferral(r.id, false, tanggapan[r.id] ?? ""), "Rujukan ditolak.")}><X /></Button></div>
              : r.case_id && !isWali ? <Link href={`/kasus/${r.case_id}`} className="text-xs text-primary hover:underline">Buka kasus</Link> : null}</TD></TR>))}</TBody></Table>}
      </CardContent></Card>
    </>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
