"use client";
import * as React from "react";
import Link from "next/link";
import { Calendar, ChevronLeft, ChevronRight, Plus, Trash2, BellRing } from "lucide-react";
import { useData } from "@/lib/data/store";
import { can } from "@/lib/auth/permissions";
import type { CalendarEvent, JenisAgenda } from "@/lib/data/types";
import { PageHeader, Forbidden } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm";
import { buildAgenda, AGENDA_COLOR, AGENDA_LABEL } from "@/lib/agenda";
import { BULAN } from "@/lib/constants";
import { addDays, cn, fmtHariTanggal, toDateStr, todayStr } from "@/lib/utils";

export default function KalenderPage() {
  const { user, db } = useData();
  const [cur, setCur] = React.useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [filter, setFilter] = React.useState<JenisAgenda | "">("");
  const [edit, setEdit] = React.useState<Partial<CalendarEvent> | null>(null);
  if (!user || !can(user, "calendar.view")) return <Forbidden />;
  const manage = can(user, "calendar.manage");
  const items = buildAgenda(db, user).filter((i) => !filter || i.jenis === filter);
  const first = (cur.getDay() + 6) % 7;
  const days = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, i) => { const n = i - first + 1; return n >= 1 && n <= days ? toDateStr(new Date(cur.getFullYear(), cur.getMonth(), n)) : null; });
  const today = todayStr();
  const now = Date.now();
  const reminders = db.calendar_events.filter((e) => { const t = new Date(`${e.tanggal}T${e.waktu_mulai || "07:00"}:00`).getTime(); return t > now && t - e.pengingat_menit * 60000 <= now + 24 * 3600000; });
  const upcoming = items.filter((i) => i.tanggal >= today && i.tanggal <= addDays(today, 14));

  return (
    <>
      <PageHeader title="Kalender Kegiatan BK" description="Terhubung dengan program BK, layanan, dan tindak lanjut kasus" icon={Calendar}
        actions={manage && <Button onClick={() => setEdit({ tanggal: today, jenis: "lainnya", waktu_mulai: "08:00", waktu_selesai: "09:00", pengingat_menit: 60 })}><Plus /> Tambah agenda</Button>} />
      {reminders.length > 0 && <div className="mb-4 flex items-start gap-2 rounded-md border border-amber-400 bg-amber-50 p-3 text-sm dark:bg-amber-950/30"><BellRing className="mt-0.5 h-4 w-4 text-amber-600" /><div><p className="font-medium">Pengingat kegiatan</p>{reminders.map((r) => <p key={r.id}>{fmtHariTanggal(r.tanggal)} {r.waktu_mulai} — {r.judul}</p>)}</div></div>}
      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <Card><CardContent className="pt-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Button size="icon" variant="outline" onClick={() => setCur(new Date(cur.getFullYear(), cur.getMonth() - 1, 1))} aria-label="Bulan sebelumnya"><ChevronLeft /></Button>
            <span className="min-w-[10rem] text-center font-semibold">{BULAN[cur.getMonth()]} {cur.getFullYear()}</span>
            <Button size="icon" variant="outline" onClick={() => setCur(new Date(cur.getFullYear(), cur.getMonth() + 1, 1))} aria-label="Bulan berikutnya"><ChevronRight /></Button>
            <Button size="sm" variant="ghost" onClick={() => { const d = new Date(); setCur(new Date(d.getFullYear(), d.getMonth(), 1)); }}>Hari ini</Button>
            <Select className="ml-auto w-56" value={filter} onChange={(e) => setFilter(e.target.value as JenisAgenda)}><option value="">Semua kegiatan</option>{Object.entries(AGENDA_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </div>
          <div className="mb-2 flex flex-wrap gap-3 text-xs">{Object.entries(AGENDA_LABEL).map(([k, v]) => <span key={k} className="flex items-center gap-1"><span className={cn("h-2.5 w-2.5 rounded-full", AGENDA_COLOR[k as JenisAgenda])} />{v}</span>)}</div>
          <div className="grid grid-cols-7 overflow-hidden rounded-md border text-xs">
            {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map((d) => <div key={d} className="border-b bg-muted/50 p-1.5 text-center font-medium"><span className="hidden sm:inline">{d}</span><span className="sm:hidden">{d.slice(0, 2)}</span></div>)}
            {cells.map((d, i) => { const list = d ? items.filter((x) => x.tanggal === d) : []; return (
              <div key={i} className={cn("min-h-[64px] border-b border-r p-1 sm:min-h-[96px]", !d && "bg-muted/20", d === today && "bg-secondary/40")} onDoubleClick={() => d && manage && setEdit({ tanggal: d, jenis: "lainnya", waktu_mulai: "08:00", waktu_selesai: "09:00", pengingat_menit: 60 })}>
                {d && <p className={cn("mb-0.5 text-right", d === today && "font-bold text-primary")}>{Number(d.slice(8))}</p>}
                <div className="space-y-0.5">{list.slice(0, 3).map((x) => {
                  const ev = x.sumber === "agenda" ? db.calendar_events.find((e) => `e-${e.id}` === x.id) : null;
                  return (
                  <button key={x.id} onClick={() => ev && manage ? setEdit(ev) : undefined} title={x.judul} className={cn("flex w-full items-center gap-1 truncate rounded px-1 py-0.5 text-left text-[10px] leading-tight hover:bg-muted sm:text-[11px]", x.status === "terlaksana" && "opacity-60")}>
                    <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", AGENDA_COLOR[x.jenis])} /><span className="hidden truncate sm:inline">{x.judul}</span></button>); })}
                  {list.length > 3 && <p className="text-[10px] text-muted-foreground">+{list.length - 3} lagi</p>}</div>
              </div>); })}
          </div>
          {manage && <p className="mt-2 text-xs text-muted-foreground">Klik dua kali tanggal untuk menambah agenda. Layanan dan tindak lanjut tampil otomatis dari modul terkait.</p>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">14 hari ke depan</CardTitle></CardHeader><CardContent>
          {upcoming.length === 0 ? <p className="text-sm text-muted-foreground">Tidak ada kegiatan.</p> : <ul className="space-y-2">{upcoming.map((x) => <li key={x.id}><Link href={x.href} className="flex gap-2 text-sm hover:underline"><span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", AGENDA_COLOR[x.jenis])} /><span><span className="block text-xs text-muted-foreground">{fmtHariTanggal(x.tanggal)} {x.waktu}</span>{x.judul}</span></Link></li>)}</ul>}
        </CardContent></Card>
      </div>
      {edit && <EventForm initial={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function EventForm({ initial, onClose }: { initial: Partial<CalendarEvent>; onClose: () => void }) {
  const { run } = useData();
  const confirm = useConfirm();
  const [f, setF] = React.useState(initial);
  const tx = (k: keyof CalendarEvent) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={initial.id ? "Edit agenda" : "Tambah agenda"}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Judul kegiatan" required className="sm:col-span-2"><Input value={f.judul ?? ""} onChange={tx("judul")} /></Field>
          <Field label="Jenis"><Select value={f.jenis} onChange={tx("jenis")}>{Object.entries(AGENDA_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label="Tanggal" required><Input type="date" value={f.tanggal ?? ""} onChange={tx("tanggal")} /></Field>
          <Field label="Mulai"><Input type="time" value={f.waktu_mulai ?? ""} onChange={tx("waktu_mulai")} /></Field>
          <Field label="Selesai"><Input type="time" value={f.waktu_selesai ?? ""} onChange={tx("waktu_selesai")} /></Field>
          <Field label="Lokasi"><Input value={f.lokasi ?? ""} onChange={tx("lokasi")} /></Field>
          <Field label="Pengingat"><Select value={f.pengingat_menit} onChange={(e) => setF({ ...f, pengingat_menit: Number(e.target.value) })}><option value={30}>30 menit sebelumnya</option><option value={60}>1 jam sebelumnya</option><option value={1440}>1 hari sebelumnya</option></Select></Field>
          <Field label="Deskripsi" className="sm:col-span-2"><Textarea value={f.deskripsi ?? ""} onChange={tx("deskripsi")} /></Field>
        </div>
        <DialogFooter>
          {initial.id && <Button variant="ghost" className="mr-auto text-destructive" onClick={async () => { if (await confirm({ title: "Hapus agenda?", message: f.judul })) { run((r) => r.deleteEvent(initial.id!), "Agenda dihapus."); onClose(); } }}><Trash2 /> Hapus</Button>}
          <Button variant="outline" onClick={onClose}>Batal</Button><Button onClick={() => { if (run((r) => r.saveEvent(f), "Agenda disimpan.")) onClose(); }}>Simpan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
