"use client";
import * as React from "react";
import { CheckCircle2, Info, AlertTriangle, XCircle, X, Inbox, ShieldAlert } from "lucide-react";
import { useData } from "@/lib/data/store";
import { cn } from "@/lib/utils";

export function Toaster() {
  const { toasts, dismiss } = useData();
  const icon = { success: CheckCircle2, error: XCircle, info: Info, warning: AlertTriangle };
  return (
    <div className="no-print fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" role="status" aria-live="polite">
      {toasts.map((t) => {
        const I = icon[t.kind];
        return (
          <div key={t.id} className={cn("flex items-start gap-2 rounded-md border bg-card p-3 text-sm shadow-lg", t.kind === "error" && "border-destructive/50", t.kind === "success" && "border-emerald-500/50")}>
            <I className={cn("mt-0.5 h-4 w-4 shrink-0", t.kind === "error" ? "text-destructive" : t.kind === "success" ? "text-emerald-600" : t.kind === "warning" ? "text-amber-500" : "text-sky-500")} />
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Tutup notifikasi"><X className="h-4 w-4 opacity-60" /></button>
          </div>
        );
      })}
    </div>
  );
}

export function PageHeader({ title, description, icon: Icon, actions }: { title: string; description?: string; icon?: React.ComponentType<{ className?: string }>; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        {Icon && <div className="rounded-lg bg-secondary p-2 text-secondary-foreground"><Icon className="h-5 w-5" /></div>}
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-muted-foreground">
      <Inbox className="h-8 w-8 opacity-50" />
      <p>{text}</p>
      {children}
    </div>
  );
}

export function SafetyAlert({ reasons }: { reasons?: string[] }) {
  return (
    <div className="rounded-lg border-2 border-rose-500 bg-rose-50 p-4 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100" role="alert">
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="space-y-1 text-sm">
          <p className="font-semibold">Peringatan: terdapat indikasi ancaman keselamatan siswa.</p>
          <p>Kasus ini harus segera ditinjau oleh guru BK yang berwenang dan ditangani sesuai prosedur perlindungan anak serta rujukan profesional sekolah (koordinasi kepala sekolah/TPPK, orang tua/wali, dan tenaga profesional). Sistem tidak mengambil keputusan apa pun secara otomatis.</p>
          {reasons && reasons.length > 0 && <ul className="list-disc pl-5 text-xs opacity-90">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
        </div>
      </div>
    </div>
  );
}

export function Forbidden() {
  return (
    <div className="mx-auto mt-16 max-w-md text-center">
      <ShieldAlert className="mx-auto h-10 w-10 text-muted-foreground" />
      <h2 className="mt-3 text-lg font-semibold">Akses dibatasi</h2>
      <p className="mt-1 text-sm text-muted-foreground">Peran Anda tidak memiliki kewenangan untuk membuka halaman ini. Data BK bersifat rahasia dan hanya dapat diakses pengguna berwenang.</p>
    </div>
  );
}

export function Stat({ label, value, icon: Icon, tone = "navy", hint }: { label: string; value: React.ReactNode; icon: React.ComponentType<{ className?: string }>; tone?: "navy" | "sky" | "emerald" | "amber" | "rose" | "violet"; hint?: string }) {
  const tones = {
    navy: "bg-navy-50 text-navy-700 dark:bg-navy-900/60 dark:text-sky-200",
    sky: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200",
    rose: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200",
    violet: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200",
  };
  return (
    <div className="rounded-lg border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
        <div className={cn("rounded-md p-1.5", tones[tone])}><Icon className="h-4 w-4" /></div>
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
