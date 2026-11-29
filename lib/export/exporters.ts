"use client";
import type { Doc } from "./doc";
import { docTables } from "./doc";
import { slug } from "../utils";

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Ekspor ke Word (.docx) memakai pustaka `docx`. */
export async function exportDocx(doc: Doc) {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, HeadingLevel, BorderStyle, PageBreak } = d;
  const children: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [];
  const font = "Times New Roman";
  const txt = (t: string, bold = false) => new TextRun({ text: t, bold, font, size: 24 });
  const cell = (t: string | number, bold = false) =>
    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(t ?? ""), bold, font, size: 20 })] })] });

  if (doc.kop) {
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: doc.kop.sekolah.toUpperCase(), bold: true, font, size: 28 })] }));
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, border: { bottom: { style: BorderStyle.DOUBLE, size: 6, color: "000000", space: 4 } }, children: [new TextRun({ text: doc.kop.alamat, font, size: 20 })] }));
  }
  for (const b of doc.blocks) {
    switch (b.type) {
      case "h1":
        children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, spacing: { before: 200, after: 120 }, children: [new TextRun({ text: b.text.toUpperCase(), bold: true, font, size: 28, color: "000000" })] }));
        break;
      case "h2":
        children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 200, after: 80 }, children: [new TextRun({ text: b.text, bold: true, font, size: 24, color: "000000" })] }));
        break;
      case "p":
        for (const line of b.text.split("\n")) children.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 80 }, children: [txt(line)] }));
        break;
      case "kv":
        children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } }, rows: b.rows.map(([k, v]) => new TableRow({ children: [cell(k), cell(": " + v)] })) }));
        break;
      case "table":
        children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ tableHeader: true, children: b.head.map((h) => cell(h, true)) }), ...b.rows.map((r) => new TableRow({ children: r.map((c) => cell(c)) }))] }));
        children.push(new Paragraph({ children: [] }));
        break;
      case "sign": {
        const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
        const party = (p: typeof b.kiri, top: string) =>
          new TableCell({ borders: { top: none, bottom: none, left: none, right: none }, children: [top, p.jabatan, "", "", "", p.nama, p.nip ? `NIP. ${p.nip}` : ""].map((t, i) => new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: t, font, size: 24, bold: i === 5, underline: i === 5 ? {} : undefined })] })) });
        children.push(new Paragraph({ children: [] }));
        children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none }, rows: [new TableRow({ children: [party(b.kiri, "Mengetahui,"), party(b.kanan, b.tempat_tanggal)] })] }));
        break;
      }
      case "pagebreak":
        children.push(new Paragraph({ children: [new PageBreak()] }));
        break;
    }
  }
  const file = new Document({
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1418, right: 1134 } } }, children }],
  });
  const blob = await Packer.toBlob(file);
  download(blob, `${slug(doc.title)}.docx`);
}

/** Ekspor ke PDF A4 memakai jsPDF + jspdf-autotable. */
export async function exportPdf(doc: Doc) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, L = 25, R = 20, maxW = W - L - R;
  let y = 20;
  const ensure = (h: number) => { if (y + h > 280) { pdf.addPage(); y = 20; } };
  pdf.setFont("times", "normal");
  if (doc.kop) {
    pdf.setFont("times", "bold").setFontSize(14).text(doc.kop.sekolah.toUpperCase(), W / 2, y, { align: "center" });
    y += 6;
    pdf.setFont("times", "normal").setFontSize(10).text(doc.kop.alamat, W / 2, y, { align: "center" });
    y += 3; pdf.setLineWidth(0.8).line(L, y, W - R, y); y += 8;
  }
  for (const b of doc.blocks) {
    if (b.type === "h1") { ensure(10); pdf.setFont("times", "bold").setFontSize(13); for (const l of pdf.splitTextToSize(b.text.toUpperCase(), maxW)) { pdf.text(l, W / 2, y, { align: "center" }); y += 6; } y += 2; }
    else if (b.type === "h2") { ensure(10); pdf.setFont("times", "bold").setFontSize(12); for (const l of pdf.splitTextToSize(b.text, maxW)) { pdf.text(l, L, y); y += 6; } }
    else if (b.type === "p") { pdf.setFont("times", "normal").setFontSize(11.5); for (const l of pdf.splitTextToSize(b.text, maxW)) { ensure(6); pdf.text(l, L, y); y += 5.4; } y += 2; }
    else if (b.type === "kv") { autoTable(pdf, { startY: y, body: b.rows.map(([k, v]) => [k, ": " + v]), theme: "plain", styles: { font: "times", fontSize: 11, cellPadding: 0.8 }, columnStyles: { 0: { cellWidth: 50 } }, margin: { left: L, right: R } }); y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4; }
    else if (b.type === "table") { autoTable(pdf, { startY: y, head: [b.head], body: b.rows.map((r) => r.map(String)), theme: "grid", styles: { font: "times", fontSize: 9, cellPadding: 1.2, lineColor: 60, lineWidth: 0.2, textColor: 20 }, headStyles: { fillColor: [232, 238, 248], textColor: 20, fontStyle: "bold" }, margin: { left: L, right: R } }); y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5; }
    else if (b.type === "sign") {
      ensure(45); y += 6; pdf.setFont("times", "normal").setFontSize(11.5);
      const cols = [L + maxW * 0.25, L + maxW * 0.75];
      pdf.text("Mengetahui,", cols[0]!, y, { align: "center" }); pdf.text(b.tempat_tanggal, cols[1]!, y, { align: "center" }); y += 5.5;
      pdf.text(b.kiri.jabatan, cols[0]!, y, { align: "center" }); pdf.text(b.kanan.jabatan, cols[1]!, y, { align: "center" }); y += 24;
      pdf.setFont("times", "bold"); pdf.text(b.kiri.nama, cols[0]!, y, { align: "center" }); pdf.text(b.kanan.nama, cols[1]!, y, { align: "center" }); y += 5.5;
      pdf.setFont("times", "normal"); if (b.kiri.nip) pdf.text(`NIP. ${b.kiri.nip}`, cols[0]!, y, { align: "center" }); if (b.kanan.nip) pdf.text(`NIP. ${b.kanan.nip}`, cols[1]!, y, { align: "center" }); y += 8;
    }
    else if (b.type === "pagebreak") { pdf.addPage(); y = 20; }
  }
  pdf.save(`${slug(doc.title)}.pdf`);
}

/** Ekspor tabel-tabel dokumen ke Excel memakai SheetJS. */
export async function exportXlsx(doc: Doc) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const tables = docTables(doc);
  if (!tables.length) {
    const rows = doc.blocks.flatMap((b) => (b.type === "p" || b.type === "h1" || b.type === "h2" ? [[b.text]] : b.type === "kv" ? b.rows : []));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[doc.title], ...rows]), "Dokumen");
  }
  tables.forEach((t, i) => {
    const ws = XLSX.utils.aoa_to_sheet([t.head, ...t.rows]);
    ws["!cols"] = t.head.map(() => ({ wch: 22 }));
    XLSX.utils.book_append_sheet(wb, ws, (t.sheet || `Tabel ${i + 1}`).slice(0, 31));
  });
  XLSX.writeFile(wb, `${slug(doc.title)}.xlsx`);
}

export async function exportRowsXlsx(filename: string, sheet: string, head: string[], rows: (string | number)[][]) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...rows]), sheet.slice(0, 31));
  XLSX.writeFile(wb, filename);
}

export function downloadText(content: string, filename: string, type = "application/json") {
  download(new Blob([content], { type }), filename);
}
