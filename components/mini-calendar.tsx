"use client";
import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AgendaItem } from "@/lib/agenda";
import { AGENDA_COLOR } from "@/lib/agenda";
import { BULAN } from "@/lib/constants";
import { cn, fmtTanggal, toDateStr, todayStr } from "@/lib/utils";

export function MiniCalendar({ items }: { items: AgendaItem[] }) {
  const [cur, setCur] = React.useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = React.useState(todayStr());
  const first = (cur.getDay() + 6) % 7;
  const days = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, i) => { const n = i - first + 1; return n >= 1 && n <= days ? toDateStr(new Date(cur.getFullYear(), cur.getMonth(), n)) : null; });
  const byDay = React.useMemo(() => { const m: Record<string, AgendaItem[]> = {}; for (const it of items) (m[it.tanggal] ??= []).push(it); return m; }, [items]);
  const list = byDay[sel] ?? [];
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button onClick={() => setCur(new Date(cur.getFullYear(), cur.getMonth() - 1, 1))} className="rounded p-1 hover:bg-muted" aria-label="Bulan sebelumnya"><ChevronLeft className="h-4 w-4" /></button>
        <span className="text-sm font-medium">{BULAN[cur.getMonth()]} {cur.getFullYear()}</span>
        <button onClick={() => setCur(new Date(cur.getFullYear(), cur.getMonth() + 1, 1))} className="rounded p-1 hover:bg-muted" aria-label="Bulan berikutnya"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[11px]">
        {["Sn", "Sl", "Rb", "Km", "Jm", "Sb", "Mg"].map((d) => <div key={d} className="py-1 text-muted-foreground">{d}</div>)}
        {cells.map((d, i) => (
          <button key={i} disabled={!d} onClick={() => d && setSel(d)} className={cn("flex h-9 flex-col items-center justify-center rounded-md", d && "hover:bg-muted", d === sel && "bg-secondary font-semibold", d === todayStr() && "ring-1 ring-primary")}>
            {d && <span>{Number(d.slice(8))}</span>}
            {d && byDay[d] && <span className="mt-0.5 flex gap-0.5">{byDay[d]!.slice(0, 3).map((x) => <span key={x.id} className={cn("h-1.5 w-1.5 rounded-full", AGENDA_COLOR[x.jenis])} />)}</span>}
          </button>
        ))}
      </div>
      <div className="mt-3 border-t pt-2">
        <p className="mb-1 text-xs font-medium text-muted-foreground">{fmtTanggal(sel)}</p>
        {list.length === 0 ? <p className="text-xs text-muted-foreground">Tidak ada kegiatan.</p> :
          <ul className="space-y-1">{list.map((x) => <li key={x.id}><Link href={x.href} className="flex items-center gap-2 text-xs hover:underline"><span className={cn("h-2 w-2 shrink-0 rounded-full", AGENDA_COLOR[x.jenis])} /><span className="truncate">{x.waktu && `${x.waktu} · `}{x.judul}</span></Link></li>)}</ul>}
      </div>
    </div>
  );
}
