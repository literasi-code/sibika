"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { Eye, Printer, FileDown, FileSpreadsheet, FileType2 } from "lucide-react";
import type { Doc } from "@/lib/export/doc";
import { exportDocx, exportPdf, exportXlsx } from "@/lib/export/exporters";
import { Button } from "./ui/button";
import { Dialog, DialogContent } from "./ui/dialog";
import { useData } from "@/lib/data/store";

/** Render dokumen sebagai halaman A4 (dipakai untuk preview dan cetak). */
export function DocView({ doc }: { doc: Doc }) {
  return (
    <div className="doc-a4">
      {doc.kop && <div style={{ textAlign: "center", borderBottom: "3px double #000", paddingBottom: 6, marginBottom: 12 }}><div style={{ fontWeight: "bold", fontSize: "14pt" }}>{doc.kop.sekolah.toUpperCase()}</div><div style={{ fontSize: "10pt" }}>{doc.kop.alamat}</div></div>}
      {doc.blocks.map((b, i) => {
        switch (b.type) {
          case "h1": return <h1 key={i}>{b.text.split("\n").map((t, j) => <div key={j}>{t}</div>)}</h1>;
          case "h2": return <h2 key={i}>{b.text}</h2>;
          case "p": return <p key={i}>{b.text}</p>;
          case "kv": return <table key={i} className="kv"><tbody>{b.rows.map(([k, v]) => <tr key={k}><td style={{ width: "35%" }}>{k}</td><td>: {v}</td></tr>)}</tbody></table>;
          case "table": return <table key={i}><thead><tr>{b.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table>;
          case "sign": return (
            <div key={i} className="sign">
              {[["Mengetahui,", b.kiri], [b.tempat_tanggal, b.kanan]].map(([top, p], j) => { const party = p as typeof b.kiri; return (
                <div key={j}><div>{top as string}</div><div>{party.jabatan}</div><div style={{ height: 64 }} /><div style={{ fontWeight: "bold", textDecoration: "underline" }}>{party.nama}</div>{party.nip && <div>NIP. {party.nip}</div>}</div>); })}
            </div>);
          case "pagebreak": return <div key={i} className="page-break" style={{ borderTop: "1px dashed #bbb", margin: "16px 0" }} />;
        }
      })}
    </div>
  );
}

/** Tombol Preview, Cetak, Download Word, PDF, dan Excel untuk sebuah dokumen. */
export function DocActions({ getDoc, label = "dokumen", excel = true, compact }: { getDoc: () => Doc; label?: string; excel?: boolean; compact?: boolean }) {
  const { run, toast } = useData();
  const [preview, setPreview] = React.useState<Doc | null>(null);
  const [printing, setPrinting] = React.useState<Doc | null>(null);
  const log = (fmt: string) => run((r) => r.audit("export", "dokumen", null, `Ekspor ${label} (${fmt})`));
  const doExport = async (fmt: string, fn: (d: Doc) => Promise<void>) => {
    try { await fn(getDoc()); log(fmt); } catch (e) { toast(`Gagal ekspor: ${(e as Error).message}`, "error"); }
  };
  React.useEffect(() => {
    if (!printing) return;
    const t = setTimeout(() => { window.print(); setPrinting(null); }, 150);
    return () => clearTimeout(t);
  }, [printing]);
  const sz = compact ? "sm" : "default";
  return (
    <>
      <Button variant="outline" size={sz} onClick={() => setPreview(getDoc())}><Eye /> Preview</Button>
      <Button variant="outline" size={sz} onClick={() => { setPrinting(getDoc()); log("cetak"); }}><Printer /> Cetak</Button>
      <Button variant="outline" size={sz} onClick={() => doExport("Word", exportDocx)}><FileType2 /> Word</Button>
      <Button variant="outline" size={sz} onClick={() => doExport("PDF", exportPdf)}><FileDown /> PDF</Button>
      {excel && <Button variant="outline" size={sz} onClick={() => doExport("Excel", exportXlsx)}><FileSpreadsheet /> Excel</Button>}
      {preview && (
        <Dialog open onOpenChange={(o) => !o && setPreview(null)}>
          <DialogContent title={`Preview ${label}`} wide className="max-w-[900px] bg-muted">
            <div className="mb-3 flex justify-end gap-2"><Button size="sm" onClick={() => { setPrinting(preview); setPreview(null); log("cetak"); }}><Printer /> Cetak</Button></div>
            <DocView doc={preview} />
          </DialogContent>
        </Dialog>
      )}
      {printing && typeof document !== "undefined" && createPortal(<div id="print-root"><DocView doc={printing} /></div>, document.body)}
    </>
  );
}
