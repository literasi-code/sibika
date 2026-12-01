import { describe, expect, it } from "vitest";
import { buildSeed } from "../lib/data/seed";
import { AccessError, Repo } from "../lib/data/repo";
import type { DB } from "../lib/data/types";
import { emailSementara, normalKelas, parseGuru, parseSekolah, roleDari } from "../lib/import/guru";

// Data guru FIKTIF
const guru = [
  ["Nama", "Peran", "NIP", "Kelas Binaan", "Email"],
  ["Ahmad Contoh, S.Pd., M.Pd.", "Kepala Sekolah", "NIP. 197001012000031001", "", ""],
  ["Rina Fiktif, S.Pd.", "Guru BK", "", "", ""],
  ["Dodi Rekaan, S.Pd.", "Wali Kelas", "", "VII.1", ""],
  ["Sinta Ilustrasi, S.Pd.", "Guru Mapel", "", "", ""],
];
const sekolah = [["Kolom", "Isi"], ["Nama Sekolah", "SMP Negeri Contoh (Fiktif)"], ["Jenjang", "SMP"], ["Alamat", "Jl. Contoh No. 1"], ["Kota/Kabupaten", "Kab. Contoh"], ["Tahun Ajaran", "2026/2027"], ["Semester", "Ganjil"]];

describe("pembaca data guru", () => {
  it("peran, kelas romawi, NIP", () => {
    expect(roleDari("Guru BK")).toBe("guru_bk");
    expect(roleDari("Walas")).toBe("wali_kelas");
    expect(roleDari("Guru Mapel")).toBeNull();
    expect(normalKelas("VII.1")).toBe("7.1");
    expect(normalKelas("IX-4")).toBe("9.4");
    expect(normalKelas("X-1")).toBe("10.1");
    expect(normalKelas("XII IPA 1")).toBe("XII IPA 1");
    const r = parseGuru(guru);
    expect(r.map((x) => x.role)).toEqual(["kepala_sekolah", "guru_bk", "wali_kelas", null]);
    expect(r[0]!.nip).toBe("197001012000031001");
    expect(r[2]!.kelas_binaan).toBe("7.1");
  });
  it("profil sekolah", () => {
    expect(parseSekolah(sekolah)).toEqual({ nama: "SMP Negeri Contoh (Fiktif)", jenjang: "SMP", alamat: "Jl. Contoh No. 1", kota: "Kab. Contoh", tahun_ajaran_aktif: "2026/2027", semester_aktif: "Ganjil" });
  });
  it("email sementara unik", () => {
    const used = new Set<string>();
    expect(emailSementara("Rina Fiktif, S.Pd.", used, "x.test")).toBe("rina.fiktif@x.test");
    expect(emailSementara("Rina Fiktif, S.Pd.", used, "x.test")).toBe("rina.fiktif2@x.test");
  });
});

describe("impor data guru", () => {
  const setup = () => {
    let db: DB = buildSeed();
    const as = (email: string) => new Repo(db, db.profiles.find((p) => p.email === email)!, { commit: (d) => { db = d; } });
    return { get db() { return db; }, as };
  };
  it("membuat akun, mengisi kepala sekolah, wali kelas siswa, dan profil sekolah; impor ulang memperbarui", () => {
    const t = setup();
    // siswa kelas 7.1 fiktif
    const r0 = t.as("guru.bk@sibika.test");
    r0.importRekapSiswa([{ berkas: "x", kelas: "7.1", siswa: [{ baris: 1, nama: "Siswa Fiktif", jk: "L" }] }]); r0.done();
    const r = t.as("admin@sibika.test");
    const res = r.importGuru(parseGuru(guru), parseSekolah(sekolah), { buatBaru: true, domainEmail: "contoh.test" });
    r.done();
    expect(res.errors).toEqual([]);
    expect(res.dibuat.map((p) => [p.role, p.email])).toEqual([["kepala_sekolah", "ahmad.contoh@contoh.test"], ["guru_bk", "rina.fiktif@contoh.test"], ["wali_kelas", "dodi.rekaan@contoh.test"]]);
    expect(res.dilewati).toHaveLength(1);
    const sc = t.db.schools[0]!;
    expect(sc).toMatchObject({ nama: "SMP Negeri Contoh (Fiktif)", jenjang: "SMP", kepala_sekolah: "Ahmad Contoh, S.Pd., M.Pd.", nip_kepala: "197001012000031001" });
    expect(t.db.students.find((s) => s.nama === "Siswa Fiktif")!.wali_kelas).toBe("Dodi Rekaan, S.Pd.");
    const r2 = t.as("admin@sibika.test");
    const res2 = r2.importGuru(parseGuru(guru), {}, { buatBaru: true, domainEmail: "contoh.test" });
    expect(res2.dibuat).toHaveLength(0);
    expect(res2.diperbarui).toBe(3);
  });
  it("mode Supabase: akun baru tanpa email ditolak, dengan email diteruskan ke server", () => {
    const t = setup();
    const rows = parseGuru(guru);
    rows[1]!.email = "rina@contoh.test";
    const res = t.as("admin@sibika.test").importGuru(rows, {}, { buatBaru: false });
    expect(res.perluDibuat.map((x) => x.email)).toEqual(["rina@contoh.test"]);
    expect(res.errors).toHaveLength(2);
  });
  it("mode Supabase: baris tanpa email mendapat email sekolah otomatis untuk dibuat di server", () => {
    const t = setup();
    const res = t.as("admin@sibika.test").importGuru(parseGuru(guru), {}, { buatBaru: false, domainEmail: "smp.contoh.test" });
    expect(res.errors).toHaveLength(0);
    expect(res.dibuat).toHaveLength(0);
    expect(res.perluDibuat).toHaveLength(3);
    expect(res.perluDibuat.every((x) => x.email.endsWith("@smp.contoh.test"))).toBe(true);
    expect(new Set(res.perluDibuat.map((x) => x.email)).size).toBe(3);
  });
  it("guru BK tidak dapat membuat akun", () => {
    const t = setup();
    expect(() => t.as("guru.bk@sibika.test").importGuru(parseGuru(guru), {}, { buatBaru: true })).toThrow(AccessError);
  });
});
