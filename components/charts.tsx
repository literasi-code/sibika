"use client";
import * as React from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { BIDANG, BIDANG_COLOR } from "@/lib/constants";

const axis = { stroke: "hsl(var(--muted-foreground))", fontSize: 11, tickLine: false, axisLine: false } as const;
const grid = <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="0" vertical={false} />;

function Tip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      {label && <p className="mb-1 font-semibold text-foreground">{label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-foreground">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-semibold tabular-nums">{p.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Satu seri (jumlah kasus per bulan): satu warna, tanpa legenda, judul kartu menamai seri. */
export function MonthlyBar({ data }: { data: { bulan: string; jumlah: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: -20, bottom: 0 }}>
        {grid}
        <XAxis dataKey="bulan" {...axis} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip content={<Tip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.6 }} />
        <Bar dataKey="jumlah" name="Kasus" fill="var(--c-single)" radius={[4, 4, 0, 0]} maxBarSize={28}>
          <LabelList dataKey="jumlah" position="top" fontSize={10} fill="hsl(var(--muted-foreground))" formatter={(v: unknown) => (Number(v) ? String(v) : "")} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Permasalahan per bidang: warna mengikuti entitas bidang, label langsung. */
export function BidangBar({ data }: { data: { bidang: string; jumlah: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 32, left: 4, bottom: 0 }}>
        <CartesianGrid stroke="hsl(var(--border))" horizontal={false} />
        <XAxis type="number" allowDecimals={false} {...axis} />
        <YAxis type="category" dataKey="bidang" width={64} {...axis} />
        <Tooltip content={<Tip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.6 }} />
        <Bar dataKey="jumlah" name="Kasus" radius={[0, 4, 4, 0]} maxBarSize={26}>
          {data.map((d) => <Cell key={d.bidang} fill={BIDANG_COLOR[d.bidang as keyof typeof BIDANG_COLOR]} />)}
          <LabelList dataKey="jumlah" position="right" fontSize={11} fill="hsl(var(--foreground))" />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Kebutuhan layanan per kelas, ditumpuk per bidang (legenda + celah 2px antarsegmen). */
export function KelasStacked({ data }: { data: Record<string, string | number>[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        {grid}
        <XAxis dataKey="kelas" {...axis} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip content={<Tip />} cursor={{ fill: "hsl(var(--muted))", opacity: 0.6 }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
        {BIDANG.map((b, i) => (
          <Bar key={b} dataKey={b} stackId="a" fill={BIDANG_COLOR[b]} stroke="hsl(var(--card))" strokeWidth={2} maxBarSize={34} radius={i === BIDANG.length - 1 ? [4, 4, 0, 0] : 0} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Grafik perkembangan indikator yang ditetapkan guru (skala 1–5). */
export function ProgressLine({ data, series }: { data: Record<string, string | number>[]; series: string[] }) {
  const colors = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)"];
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: -20, bottom: 0 }}>
        {grid}
        <XAxis dataKey="tanggal" {...axis} />
        <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} {...axis} />
        <Tooltip content={<Tip />} />
        {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />}
        {series.slice(0, 4).map((s, i) => (
          <Line key={s} type="monotone" dataKey={s} stroke={colors[i]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "hsl(var(--card))", fill: colors[i] }} activeDot={{ r: 6 }} connectNulls />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
