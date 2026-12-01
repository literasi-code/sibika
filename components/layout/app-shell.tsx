"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronsLeft, ChevronsRight, LogOut, Menu, Moon, Search, Sparkles, Sun, X, UserCircle2, Loader2, KeyRound } from "lucide-react";
import { useData, useScoped } from "@/lib/data/store";
import { canNav } from "@/lib/auth/permissions";
import { NAV } from "./nav";
import { Logo } from "../logo";
import { useTheme } from "../theme";
import { cn, initials } from "@/lib/utils";
import { APP_NAME, ROLE_LABEL, TAGLINE } from "@/lib/constants";
import { Dropdown, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger } from "../ui/dropdown";
import { buildNotifications } from "@/lib/notifications";
import { Button } from "../ui/button";
import { AIAssistant } from "../ai-assistant";
import { Forbidden } from "../ui/misc";
import { ChangePasswordDialog } from "../change-password";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, user, logout, school, mode, loadError } = useData();
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [aiOpen, setAiOpen] = React.useState(false);
  const [pwOpen, setPwOpen] = React.useState(false);

  React.useEffect(() => {
    try { setCollapsed(localStorage.getItem("sibika-sidebar") === "1"); } catch {}
  }, []);
  React.useEffect(() => { if (ready && !user && !loadError) router.replace("/login"); }, [ready, user, loadError, router]);
  React.useEffect(() => setMobileOpen(false), [pathname]);
  // Penjaga rute: halaman di luar kewenangan peran tidak dirender.
  const navItem = NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));
  const allowed = !navItem || canNav(user ?? null, navItem.key);
  const home = NAV.find((n) => canNav(user ?? null, n.key))?.href;
  React.useEffect(() => {
    if (ready && user && !allowed && pathname === "/dashboard" && home) router.replace(home);
  }, [ready, user, allowed, pathname, home, router]);

  if (ready && !user && loadError) return <LoadErrorScreen message={loadError} />;
  if (!ready || !user) {
    return <div className="flex h-screen items-center justify-center text-muted-foreground"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Memuat SIBIKA…</div>;
  }

  const toggle = () => setCollapsed((c) => { try { localStorage.setItem("sibika-sidebar", c ? "0" : "1"); } catch {} return !c; });
  const items = NAV.filter((n) => canNav(user, n.key));

  const sidebar = (mobile: boolean) => (
    <aside className={cn("no-print flex h-full flex-col bg-sidebar text-sidebar-foreground", mobile ? "w-72" : collapsed ? "w-[68px]" : "w-64", "transition-[width] duration-200")}>
      <div className="flex h-14 items-center gap-2 border-b border-white/10 px-3">
        <Logo className="h-8 w-8 shrink-0" />
        {(!collapsed || mobile) && (
          <div className="min-w-0">
            <p className="font-bold leading-tight tracking-wide">{APP_NAME}</p>
            <p className="truncate text-[10px] text-sky-200/80">{TAGLINE}</p>
          </div>
        )}
        {mobile && <button className="ml-auto rounded p-1 hover:bg-white/10" onClick={() => setMobileOpen(false)} aria-label="Tutup menu"><X className="h-5 w-5" /></button>}
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Navigasi utama">
        {items.map((n) => {
          const active = pathname === n.href || pathname.startsWith(n.href + "/");
          return (
            <Link key={n.key} href={n.href} title={collapsed && !mobile ? n.label : undefined}
              className={cn("flex items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors", active ? "bg-sky-400/15 font-medium text-white shadow-[inset_3px_0_0_#10b981]" : "text-sky-100/80 hover:bg-white/5 hover:text-white", collapsed && !mobile && "justify-center px-0")}>
              <n.icon className="h-[18px] w-[18px] shrink-0" />
              {(!collapsed || mobile) && <span className="truncate">{n.label}</span>}
            </Link>
          );
        })}
      </nav>
      {!mobile && (
        <button onClick={toggle} className="m-2 flex items-center justify-center gap-2 rounded-md p-2 text-xs text-sky-100/70 hover:bg-white/5" aria-label={collapsed ? "Perbesar sidebar" : "Perkecil sidebar"}>
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Perkecil</>}
        </button>
      )}
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <div className="hidden md:block">{sidebar(false)}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative h-full">{sidebar(true)}</div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex h-14 shrink-0 items-center gap-2 border-b bg-card px-3 sm:px-4">
          <button className="rounded p-1.5 hover:bg-muted md:hidden" onClick={() => setMobileOpen(true)} aria-label="Buka menu"><Menu className="h-5 w-5" /></button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-1">
            {mode === "demo" && <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 lg:inline">Mode demo · data fiktif</span>}
            {user.role === "guru_bk" && (
              <Button variant="ghost" size="sm" onClick={() => setAiOpen(true)} className="text-primary"><Sparkles /> <span className="hidden sm:inline">AI Assistant</span></Button>
            )}
            <Notifications />
            <ThemeToggle />
            <Dropdown>
              <DropdownTrigger asChild>
                <button className="flex items-center gap-2 rounded-md p-1 hover:bg-muted" aria-label="Menu pengguna">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials(user.nama)}</span>
                  <span className="hidden text-left lg:block">
                    <span className="block max-w-[10rem] truncate text-sm font-medium leading-tight">{user.nama}</span>
                    <span className="block text-[11px] text-muted-foreground">{ROLE_LABEL[user.role]}</span>
                  </span>
                </button>
              </DropdownTrigger>
              <DropdownContent>
                <DropdownLabel>{user.email}</DropdownLabel>
                <DropdownLabel className="font-normal">{school.nama}</DropdownLabel>
                <DropdownSeparator />
                {canNav(user, "pengaturan") && <DropdownItem onSelect={() => router.push("/pengaturan")}><UserCircle2 /> Pengaturan</DropdownItem>}
                <DropdownItem onSelect={() => setPwOpen(true)}><KeyRound /> Ganti kata sandi</DropdownItem>
                <DropdownItem onSelect={() => logout()} className="text-destructive"><LogOut /> Keluar</DropdownItem>
              </DropdownContent>
            </Dropdown>
          </div>
        </header>
        {pwOpen && <ChangePasswordDialog onClose={() => setPwOpen(false)} />}
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl p-3 sm:p-5 lg:p-6">{allowed ? children : <Forbidden />}</div>
        </main>
      </div>
      {aiOpen && <AIAssistant onClose={() => setAiOpen(false)} />}
    </div>
  );
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button onClick={toggle} className="rounded-md p-2 hover:bg-muted" aria-label={theme === "dark" ? "Mode terang" : "Mode gelap"} title={theme === "dark" ? "Mode terang" : "Mode gelap"}>
      {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}

function Notifications() {
  const { db, user } = useData();
  const [read, setRead] = React.useState<string[]>([]);
  React.useEffect(() => { try { setRead(JSON.parse(localStorage.getItem("sibika-read") || "[]")); } catch {} }, []);
  const list = React.useMemo(() => (user ? buildNotifications(db, user) : []), [db, user]);
  const unread = list.filter((n) => !read.includes(n.id));
  const markAll = () => { const ids = list.map((n) => n.id); setRead(ids); try { localStorage.setItem("sibika-read", JSON.stringify(ids)); } catch {} };
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button className="relative rounded-md p-2 hover:bg-muted" aria-label={`Notifikasi (${unread.length} belum dibaca)`}>
          <Bell className="h-[18px] w-[18px]" />
          {unread.length > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{unread.length}</span>}
        </button>
      </DropdownTrigger>
      <DropdownContent className="w-[min(22rem,calc(100vw-1rem))]">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-sm font-semibold">Notifikasi aktivitas</span>
          {unread.length > 0 && <button className="text-xs text-primary hover:underline" onClick={markAll}>Tandai dibaca</button>}
        </div>
        <DropdownSeparator />
        <div className="max-h-96 overflow-y-auto">
          {list.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted-foreground">Tidak ada notifikasi.</p>}
          {list.map((n) => (
            <DropdownItem key={n.id} asChild>
              <Link href={n.href} className={cn("flex flex-col items-start gap-0.5", !read.includes(n.id) && "bg-secondary/40")}>
                <span className={cn("text-sm font-medium", n.level === "danger" && "text-rose-600", n.level === "warning" && "text-amber-600")}>{n.title}</span>
                <span className="text-xs text-muted-foreground">{n.body}</span>
              </Link>
            </DropdownItem>
          ))}
        </div>
      </DropdownContent>
    </Dropdown>
  );
}

function GlobalSearch() {
  const { db, user } = useData();
  const { students, cases } = useScoped();
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  const results = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2 || !user) return [];
    const r: { label: string; sub: string; href: string; group: string }[] = [];
    for (const x of students) if (x.nama.toLowerCase().includes(s) || x.nis.includes(s)) r.push({ group: "Siswa", label: x.nama, sub: `${x.nis} · ${x.kelas}`, href: user.role === "wali_kelas" ? "/rujukan" : `/siswa/${x.id}` });
    for (const c of cases) {
      const st = db.students.find((x) => x.id === c.student_id);
      if (c.nomor_kasus.toLowerCase().includes(s) || c.kategori.toLowerCase().includes(s) || st?.nama.toLowerCase().includes(s)) r.push({ group: "Kasus", label: c.nomor_kasus, sub: `${c.kategori} · ${st?.nama ?? ""}`, href: `/kasus/${c.id}` });
    }
    if (canNav(user, "rpl")) for (const d of db.rpl_documents) if (d.judul.toLowerCase().includes(s)) r.push({ group: "RPL", label: d.judul, sub: d.status, href: `/rpl/${d.id}` });
    if (canNav(user, "program-tahunan")) for (const p of [...db.annual_programs, ...db.semester_programs]) if (p.judul.toLowerCase().includes(s)) r.push({ group: "Program", label: p.judul, sub: p.status, href: `${db.annual_programs.includes(p) ? "/program-tahunan" : "/program-semester"}?id=${p.id}` });
    if (canNav(user, "laporan")) for (const p of db.reports) if (p.judul.toLowerCase().includes(s) && (p.agregat || user.role === "guru_bk")) r.push({ group: "Laporan", label: p.judul, sub: p.status, href: `/laporan?id=${p.id}` });
    return r.slice(0, 12);
  }, [q, students, cases, db, user]);

  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input ref={ref} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Cari siswa, kasus, RPL, program… (Ctrl+K)" aria-label="Pencarian global"
        className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-11 z-50 max-h-96 overflow-y-auto rounded-md border bg-popover p-1 shadow-lg">
          {results.length === 0 && <p className="p-3 text-sm text-muted-foreground">Tidak ditemukan.</p>}
          {results.map((r, i) => (
            <button key={i} onMouseDown={() => { router.push(r.href); setQ(""); }} className="flex w-full items-center gap-3 rounded px-2 py-1.5 text-left hover:bg-muted">
              <span className="w-16 shrink-0 text-[10px] font-semibold uppercase text-muted-foreground">{r.group}</span>
              <span className="min-w-0"><span className="block truncate text-sm">{r.label}</span><span className="block truncate text-xs text-muted-foreground">{r.sub}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Ditampilkan bila data awal gagal dimuat, agar pengguna tidak melihat putaran tanpa akhir. */
export function LoadErrorScreen({ message }: { message: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-lg border bg-card p-6 shadow-sm">
        <h1 className="text-lg font-semibold">SIBIKA belum dapat terhubung ke basis data</h1>
        <p className="mt-2 text-sm text-destructive" role="alert">{message}</p>
        <p className="mt-3 text-sm text-muted-foreground">Buka <a className="underline" href="/api/cek">halaman cek koneksi</a> untuk melihat pengaturan mana yang bermasalah, lalu kirim tangkapan layarnya ke pengelola aplikasi.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => location.reload()}>Coba lagi</Button>
          <Button variant="outline" onClick={() => { location.href = "/login"; }}>Ke halaman masuk</Button>
        </div>
      </div>
    </div>
  );
}
