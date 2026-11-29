"use client";
import * as React from "react";
import { Sparkles, X, Copy, Loader2, ShieldCheck } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { AI_TASKS, anonymizeText, type AITask } from "@/lib/ai/anonymize";
import { ruleBased } from "@/lib/ai/rulebased";
import { Button } from "./ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "./ui/form";
import { Badge } from "./ui/badge";

export function AIAssistant({ onClose }: { onClose: () => void }) {
  const { db, school, toast, run } = useData();
  const { cases } = useScoped();
  const [task, setTask] = React.useState<AITask>("ringkas_kasus");
  const [caseId, setCaseId] = React.useState("");
  const [topik, setTopik] = React.useState("");
  const [izin, setIzin] = React.useState(false);
  const [out, setOut] = React.useState("");
  const [sumber, setSumber] = React.useState<"" | "ai" | "rule-based">("");
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState<{ configured: boolean } | null>(null);
  const t = AI_TASKS.find((x) => x.value === task)!;

  React.useEffect(() => { fetch("/api/ai").then((r) => r.json()).then(setStatus).catch(() => setStatus({ configured: false })); }, []);
  const aiOn = !!status?.configured && school.pengaturan.ai_aktif;

  const go = async () => {
    const c = cases.find((x) => x.id === caseId) ?? null;
    if (t.butuhKasus && !c) { toast("Pilih kasus terlebih dahulu.", "warning"); return; }
    const st = c ? db.students.find((s) => s.id === c.student_id) ?? null : null;
    setBusy(true); setOut("");
    try {
      if (aiOn && (!c || izin)) {
        // Hanya kategori, bidang, urgensi, dan deskripsi yang telah dianonimkan. Observasi & wawancara tidak dikirim.
        const konteks = c ? anonymizeText(`Bidang: ${c.bidang}\nKategori: ${c.kategori}\nUrgensi: ${c.urgensi}\nKelas: ${c.kelas.split("-")[0]}\nDeskripsi (teranonim): ${c.deskripsi}`, st ? [st.nama] : []) : "";
        const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task, konteks, topik }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Gagal");
        setOut(j.text); setSumber("ai");
        run((repo) => repo.audit("ai", "ai", c?.id ?? null, `Memakai AI eksternal (${t.label}) dengan data teranonim`));
      } else {
        setOut(ruleBased(task, db, c, st, topik)); setSumber("rule-based");
      }
    } catch (e) {
      toast(`${(e as Error).message}. Beralih ke rule-based.`, "warning");
      setOut(ruleBased(task, db, c, st, topik)); setSumber("rule-based");
    } finally { setBusy(false); }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="flex h-full w-full max-w-md flex-col border-l bg-card shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="AI Assistant BK">
        <div className="flex items-center gap-2 border-b p-4">
          <Sparkles className="h-5 w-5 text-primary" />
          <div className="flex-1"><p className="font-semibold">AI Assistant BK</p><p className="text-xs text-muted-foreground">Mode: {aiOn ? "AI eksternal (data dianonimkan)" : "Rule-based (lokal)"}</p></div>
          <button onClick={onClose} aria-label="Tutup"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <Field label="Tugas"><Select value={task} onChange={(e) => setTask(e.target.value as AITask)}>{AI_TASKS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select></Field>
          {t.butuhKasus ? (
            <Field label="Kasus"><Select value={caseId} onChange={(e) => setCaseId(e.target.value)}><option value="">— pilih kasus —</option>{cases.map((c) => <option key={c.id} value={c.id}>{c.nomor_kasus} · {c.kategori}</option>)}</Select></Field>
          ) : (
            <Field label="Topik/kebutuhan (opsional)"><Input value={topik} onChange={(e) => setTopik(e.target.value)} placeholder="mis. Manajemen emosi" /></Field>
          )}
          {aiOn && t.butuhKasus && <Checkbox checked={izin} onChange={setIzin} label="Saya berwenang dan mengizinkan pengiriman kategori serta deskripsi kasus yang telah dianonimkan ke layanan AI. Tanpa izin, sistem memakai rule-based." />}
          <div className="flex items-start gap-2 rounded-md bg-secondary/50 p-2 text-xs"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />Nama, NIS/NISN, alamat, identitas keluarga, hasil observasi, dan hasil wawancara tidak pernah dikirim ke layanan AI eksternal. API key hanya tersimpan di server.</div>
          <Button onClick={go} disabled={busy} className="w-full">{busy ? <Loader2 className="animate-spin" /> : <Sparkles />} Buat draf</Button>
          {out && (
            <div className="space-y-2">
              <div className="flex items-center justify-between"><Badge variant={sumber === "ai" ? "default" : "muted"}>{sumber === "ai" ? "Draf AI" : "Draf rule-based"}</Badge>
                <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(out); toast("Disalin."); }}><Copy /> Salin</Button></div>
              <Textarea value={out} onChange={(e) => setOut(e.target.value)} className="min-h-[300px] font-mono text-xs" />
              <p className="text-xs text-muted-foreground">Draf ini wajib ditinjau guru BK. AI tidak boleh dan tidak dipakai untuk mengarang hasil wawancara, hasil layanan, diagnosis, atau perkembangan siswa.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
