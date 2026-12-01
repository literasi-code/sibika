"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogIn, ShieldCheck } from "lucide-react";
import { useData } from "@/lib/data/store";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Logo } from "@/components/logo";
import { APP_FULL, APP_NAME, ROLE_LABEL, TAGLINE } from "@/lib/constants";
import { DEMO_PASSWORD } from "@/lib/data/seed";

export default function LoginPage() {
  const { login, user, ready, mode, db, logoutReason, resetDemo, loadError } = useData();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [fails, setFails] = React.useState(0);

  React.useEffect(() => { if (ready && user) router.replace("/dashboard"); }, [ready, user, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fails >= 5) { setErr("Terlalu banyak percobaan. Muat ulang halaman dan coba lagi."); return; }
    setBusy(true); setErr(null);
    const r = await login(email, password);
    setBusy(false);
    if (r) { setErr(r); setFails((f) => f + 1); } else router.replace("/dashboard");
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between bg-sidebar p-10 text-white lg:flex">
        <div className="flex items-center gap-3"><Logo className="h-10 w-10" /><span className="text-xl font-bold tracking-wide">{APP_NAME}</span></div>
        <div>
          <h1 className="text-3xl font-bold leading-tight">{APP_FULL}</h1>
          <p className="mt-3 text-lg text-sky-200">{TAGLINE}</p>
          <ul className="mt-8 space-y-2 text-sm text-sky-100/80">
            <li>• Pencatatan kasus terstruktur dengan timeline perkembangan</li>
            <li>• Draf analisis &amp; rekomendasi layanan yang divalidasi guru BK</li>
            <li>• Generator program BK, RPL, jurnal, dan laporan otomatis</li>
            <li>• Kontrol akses berbasis peran &amp; audit log untuk menjaga kerahasiaan</li>
          </ul>
        </div>
        <p className="flex items-center gap-2 text-xs text-sky-200/70"><ShieldCheck className="h-4 w-4" /> Data siswa adalah data anak. Akses hanya untuk pengguna berwenang.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-3 lg:hidden"><Logo className="h-10 w-10" /><div><p className="text-xl font-bold">{APP_NAME}</p><p className="text-xs text-muted-foreground">{TAGLINE}</p></div></div>
          <h2 className="text-2xl font-bold">Masuk</h2>
          <p className="mt-1 text-sm text-muted-foreground">Gunakan akun yang diberikan administrator sekolah.</p>
          {logoutReason && <p className="mt-4 rounded-md bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">{logoutReason}</p>}
          {loadError && <p className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{loadError} <a className="underline" href="/api/cek">Cek koneksi</a></p>}
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="Email"><Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
            <Field label="Kata sandi"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
            {err && <p className="text-sm text-destructive" role="alert">{err}</p>}
            <Button type="submit" className="w-full" disabled={busy || !ready}>{busy ? <Loader2 className="animate-spin" /> : <LogIn />} Masuk</Button>
          </form>
          {mode === "demo" && ready && (
            <div className="mt-8 rounded-lg border bg-card p-4">
              <p className="text-sm font-semibold">Akun demo (data fiktif)</p>
              <p className="mt-1 text-xs text-muted-foreground">Kata sandi semua akun: <code className="rounded bg-muted px-1">{DEMO_PASSWORD}</code>. Klik untuk mengisi.</p>
              <div className="mt-3 grid gap-1.5">
                {db.profiles.filter((p) => p.aktif).map((p) => (
                  <button key={p.id} type="button" onClick={() => { setEmail(p.email); setPassword(DEMO_PASSWORD); }} className="flex items-center justify-between rounded-md border px-3 py-1.5 text-left text-xs hover:bg-muted">
                    <span className="truncate">{p.nama}</span><span className="ml-2 shrink-0 text-muted-foreground">{ROLE_LABEL[p.role]}{p.kelas_binaan ? ` ${p.kelas_binaan}` : ""}</span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={resetDemo} className="mt-3 text-xs text-muted-foreground underline">Atur ulang data demo</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
