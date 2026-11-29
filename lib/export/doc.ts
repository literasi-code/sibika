/** Model dokumen netral yang dipakai untuk preview A4, cetak, dan ekspor Word/PDF/Excel. */
export type DocBlock =
  | { type: "h1"; text: string }
  | { type: "h2"; text: string }
  | { type: "p"; text: string }
  | { type: "kv"; rows: [string, string][] }
  | { type: "table"; head: string[]; rows: (string | number)[][]; sheet?: string }
  | { type: "sign"; tempat_tanggal: string; kiri: SignParty; kanan: SignParty }
  | { type: "pagebreak" };

export interface SignParty {
  jabatan: string;
  nama: string;
  nip: string;
}

export interface Doc {
  title: string;
  kop?: { sekolah: string; alamat: string };
  blocks: DocBlock[];
}

export function docTables(doc: Doc) {
  return doc.blocks.filter((b): b is Extract<DocBlock, { type: "table" }> => b.type === "table");
}
