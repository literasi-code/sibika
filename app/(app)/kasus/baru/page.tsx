"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { FilePlus2 } from "lucide-react";
import { useData } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import { PageHeader, Forbidden } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { CaseForm } from "@/components/kasus/case-form";

function Inner() {
  const { user } = useData();
  const router = useRouter();
  const sp = useSearchParams();
  if (!user || !can(user, "cases.manage")) return <Forbidden />;
  return (
    <>
      <PageHeader title="Catat kasus baru" description="Setelah disimpan, sistem dapat menyusun draf analisis kebutuhan dan rekomendasi layanan." icon={FilePlus2} />
      <Card><CardContent className="pt-5"><CaseForm initial={{ student_id: sp.get("siswa") ?? undefined }} onSaved={(c) => router.push(`/kasus/${c.id}?baru=1`)} onCancel={() => router.back()} /></CardContent></Card>
    </>
  );
}
export default function Page() { return <Suspense><Inner /></Suspense>; }
