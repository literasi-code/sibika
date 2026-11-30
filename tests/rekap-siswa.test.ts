import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { buildSeed } from "../lib/data/seed";
import { AccessError, Repo } from "../lib/data/repo";
import type { DB } from "../lib/data/types";
import { cariSiswa, isRekapSekolah, jenjangDari, kelasDariNamaBerkas, rapikanNamaSekolah, parseRekapSiswa, type Cell } from "../lib/import/rekap-siswa";

// Lembar rekap kelas FIKTIF dengan tata letak seperti berkas rekap sekolah.
const rekap = (kelas = "7.2"): Cell[][] => [
  ["REKAP NILAI RAPOR SEMESTER GANJIL TAHUN 2026"],
  ["SMP NEGERI CONTOH (FIKTIF)"],
  [null, "Mapel : ", null, `KELAS : ${kelas}`],
  ["NO", "NAMA SISWA", "JK"],
  [null, null, "L/P", "Formatif", null, null, "Nr", "Sumatif", null, null, "Nr", "STS", "SAS", "NILAI RAPOR"],
  [null, null, null, 1, 2, 3, null, "TP 1", "TP 2", "TP 3"],
  [1, "Budi  Contoh", "L", 100, 90, 90],
  [2, "Sari Fiktif", "P"],
  [3, "Dewi Rekaan", null],
  [],
  [null, null, null, null, null, null, null, null, null, null, "Kota Contoh, Desember 2026"],
  [null, null, null, null, null, null, null, null, null, null, "Nama Guru"],
];

describe("pembaca berkas rekap kelas", () => {
  it("mengambil nama, L/P, dan kelas saja", () => {
    const r = parseRekapSiswa(rekap(), "x.xlsx");
    expect(r.kelas).toBe("7.2");
    expect(r.sekolah).toBe("SMP NEGERI CONTOH (FIKTIF)");
    expect(r.siswa).toEqual([
      { baris: 7, nama: "Budi Contoh", jk: "L" },
      { baris: 8, nama: "Sari Fiktif", jk: "P" },
      { baris: 9, nama: "Dewi Rekaan", jk: null },
    ]);
    expect(Object.keys(r.siswa[0]!)).not.toContain("nilai");
    expect(r.peringatan.join(" ")).toMatch(/tanpa keterangan L\/P/);
  });
  it("membaca .xlsx sungguhan (teks terformat SheetJS)", () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rekap("9.4")), "Sheet1");
    const back = XLSX.read(XLSX.write(wb, { type: "array", bookType: "xlsx" }), { type: "array" });
    const grid = XLSX.utils.sheet_to_json<Cell[]>(back.Sheets.Sheet1!, { header: 1, raw: false, defval: null, blankrows: true });
    expect(isRekapSekolah(grid)).toBe(true);
    expect(parseRekapSiswa(grid).siswa).toHaveLength(3);
  });
  it("template SIBIKA tidak dianggap berkas rekap", () => {
    expect(isRekapSekolah([["NIS", "NISN", "Nama", "Kelas"], ["1", "", "A", "X-1"]])).toBe(false);
  });
  it("kelas dari nama berkas bila tidak tertulis", () => {
    expect(kelasDariNamaBerkas("rekap nilai kls 9.4. 2026 ganjil.xlsx")).toBe("9.4");
    expect(kelasDariNamaBerkas("rekap_nilai_kls_8.3__2026.xlsx")).toBe("8.3");
    const rows = rekap(); rows[2] = [null, "Mapel :"];
    expect(parseRekapSiswa(rows, "rekap kls 8.1 2026.xlsx").kelas).toBe("8.1");
  });
});

describe("nama sekolah dari berkas", () => {
  it("dirapikan dan jenjang dikenali", () => {
    expect(rapikanNamaSekolah("SMP NEGERI 9 KOTA CONTOH")).toBe("SMP Negeri 9 Kota Contoh");
    expect(rapikanNamaSekolah("SMA Harapan")).toBe("SMA Harapan");
    expect(jenjangDari("SMP Negeri 9 Kota Contoh")).toBe("SMP");
  });
});

describe("impor daftar siswa dari berkas rekap", () => {
  const setup = () => {
    let db: DB = buildSeed();
    const as = (email: string) => new Repo(db, db.profiles.find((p) => p.email === email)!, { commit: (d) => { db = d; } });
    return { get db() { return db; }, as };
  };
  const file = (kelas = "7.2") => ({ berkas: `rekap ${kelas}.xlsx`, ...parseRekapSiswa(rekap(kelas)) });

  it("menambah siswa dengan NIS sementara, aman diimpor ulang", () => {
    const t = setup();
    const before = t.db.students.length;
    const r = t.as("guru.bk@sibika.test");
    expect(r.importRekapSiswa([file()])).toEqual({ baru: 3, sudahAda: 0, errors: [] });
    expect(r.importRekapSiswa([file()])).toEqual({ baru: 0, sudahAda: 3, errors: [] });
    r.done();
    expect(t.db.students.length).toBe(before + 3);
    const budi = t.db.students.find((s) => s.nama === "Budi Contoh")!;
    expect(budi).toMatchObject({ kelas: "7.2", jenis_kelamin: "L" });
    expect(budi.nis).toMatch(/^TMP-72-\d{3}$/);
    expect(t.db.audit_logs.filter((a) => a.tabel === "students" && a.aksi === "create")).toHaveLength(0);
    expect(t.db.audit_logs.filter((a) => a.tabel === "students" && a.aksi === "import")).toHaveLength(2);
  });
  it("nama sama di kelas berbeda adalah siswa berbeda", () => {
    const t = setup();
    const r = t.as("guru.bk@sibika.test");
    expect(r.importRekapSiswa([file("7.1"), file("7.2")]).baru).toBe(6);
    expect(cariSiswa(r.db.students, "budi contoh", "7.1")).not.toBeNull();
  });
  it("kelas wajib diisi", () => {
    const t = setup();
    expect(t.as("guru.bk@sibika.test").importRekapSiswa([{ ...file(), kelas: " " }]).errors[0]).toMatch(/kelas wajib/);
  });
  it("hanya peran berwenang", () => {
    const t = setup();
    expect(() => t.as("walikelas.x1@sibika.test").importRekapSiswa([file()])).toThrow(AccessError);
    expect(() => t.as("kepsek@sibika.test").importRekapSiswa([file()])).toThrow(AccessError);
  });
});
