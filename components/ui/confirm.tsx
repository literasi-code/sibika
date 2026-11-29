"use client";
import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogFooter } from "./dialog";
import { Button } from "./button";

type Opts = { title: string; message: React.ReactNode; confirmText?: string; destructive?: boolean };
const Ctx = React.createContext<(o: Opts) => Promise<boolean>>(async () => false);

/** Konfirmasi sebelum tindakan berisiko, misalnya menghapus data. */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<(Opts & { resolve: (v: boolean) => void }) | null>(null);
  const ask = React.useCallback((o: Opts) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
  return (
    <Ctx.Provider value={ask}>
      {children}
      <Dialog open={!!state} onOpenChange={(o) => !o && close(false)}>
        {state && (
          <DialogContent title={state.title}>
            <div className="flex gap-3">
              {state.destructive !== false && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />}
              <div className="text-sm">{state.message}</div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => close(false)}>Batal</Button>
              <Button variant={state.destructive === false ? "default" : "destructive"} onClick={() => close(true)}>{state.confirmText ?? "Ya, hapus"}</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </Ctx.Provider>
  );
}
export const useConfirm = () => React.useContext(Ctx);
