"use client";
import * as React from "react";
import Link from "next/link";
import { Lightbulb, ShieldAlert } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import { PageHeader, Empty, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { RecommendationPanel } from "@/components/kasus/recommendation-panel";
import { cn, fmtTanggal } from "@/lib/utils";

export default function RekomendasiPage() {
  const { user, db } = useData();
  const { caseIds } = useScoped();
  const [status, setStatus] = React.useState("draf");
  const [sel, setSel] = React.useState<string | null>(null);
  if (!user || !can(user, "recommendations.manage")) return <Forbidden />;
  const all = db.service_recommendations.filter((r) => caseIds.has(r.case_id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const list = all.filter((r) => !status || r.status === status);
  const cur = all.find((r) => r.id === sel) ?? list[0];
  const kasus = (id: string) => db.cases.find((c) => c.id === id);
  const nama = (id: string) => db.students.find((s) => s.id === id)?.nama ?? "-";
  return (
    <>
      <PageHeader title="Rekomendasi Layanan BK" description="Tinjau, ubah, setujui, atau tolak draf rekomendasi yang disusun dari data kasus" icon={Lightbulb} />
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Card><CardContent className="pt-4">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setSel(null); }} className="mb-3"><option value="draf">Menunggu tinjauan ({all.filter((r) => r.status === "draf").length})</option><option value="disetujui">Disetujui ({all.filter((r) => r.status === "disetujui").length})</option><option value="ditolak">Ditolak ({all.filter((r) => r.status === "ditolak").length})</option><option value="">Semua ({all.length})</option></Select>
          {list.length === 0 ? <Empty text="Tidak ada rekomendasi." /> : <ul className="max-h-[70vh] space-y-1 overflow-y-auto">{list.map((r) => { const c = kasus(r.case_id); return (
            <li key={r.id}><button onClick={() => setSel(r.id)} className={cn("w-full rounded-md border p-2 text-left hover:bg-muted", cur?.id === r.id && "border-primary bg-secondary/40")}>
              <div className="flex items-center gap-1 text-sm font-medium">{r.peringatan_keselamatan && <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />}{nama(r.student_id)}</div>
              <p className="text-xs text-muted-foreground">{c?.nomor_kasus} · {c?.kategori} · {fmtTanggal(r.created_at)}</p>
              <Badge className="mt-1" variant={r.status === "disetujui" ? "accent" : r.status === "ditolak" ? "destructive" : "warning"}>{r.status}</Badge>
            </button></li>); })}</ul>}
        </CardContent></Card>
        <Card><CardContent className="pt-5">
          {cur ? <>
            <p className="mb-3 text-sm">Kasus: <Link className="font-medium text-primary hover:underline" href={`/kasus/${cur.case_id}`}>{kasus(cur.case_id)?.nomor_kasus} — {nama(cur.student_id)}</Link></p>
            <RecommendationPanel rec={cur} />
          </> : <Empty text="Pilih rekomendasi di sebelah kiri." />}
        </CardContent></Card>
      </div>
    </>
  );
}
