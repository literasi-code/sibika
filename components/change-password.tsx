"use client";
import * as React from "react";
import { useData } from "@/lib/data/store";
import { Dialog, DialogContent, DialogFooter } from "./ui/dialog";
import { Field, Input } from "./ui/form";
import { Button } from "./ui/button";

/** Dialog untuk pengguna mengganti kata sandinya sendiri (misalnya kata sandi sementara dari admin). */
export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const { changePassword, toast } = useData();
  const [lama, setLama] = React.useState("");
  const [baru, setBaru] = React.useState("");
  const [ulang, setUlang] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (baru !== ulang) return setErr("Ulangi kata sandi baru dengan sama persis.");
    setBusy(true);
    const msg = await changePassword(lama, baru);
    setBusy(false);
    if (msg) return setErr(msg);
    toast("Kata sandi berhasil diganti.");
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Ganti kata sandi" description="Gunakan kata sandi yang hanya Anda ketahui. Minimal 8 karakter, berisi huruf dan angka.">
        <form onSubmit={simpan} className="grid gap-3">
          <Field label="Kata sandi saat ini" required><Input type="password" autoComplete="current-password" value={lama} onChange={(e) => setLama(e.target.value)} /></Field>
          <Field label="Kata sandi baru" required><Input type="password" autoComplete="new-password" value={baru} onChange={(e) => setBaru(e.target.value)} /></Field>
          <Field label="Ulangi kata sandi baru" required><Input type="password" autoComplete="new-password" value={ulang} onChange={(e) => setUlang(e.target.value)} /></Field>
          {err && <p className="text-sm text-destructive" role="alert">{err}</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Batal</Button><Button type="submit" disabled={busy || !lama || !baru}>Simpan</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
