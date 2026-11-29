import "./shims/storage";
import * as React from "react";
import { createRoot } from "react-dom/client";
import { DataProvider } from "@/lib/data/store";
import { ThemeProvider } from "@/components/theme";
import { ConfirmProvider } from "@/components/ui/confirm";
import { Toaster } from "@/components/ui/misc";
import { AppShell } from "@/components/layout/app-shell";
import { useLoc, go } from "./shims/router";
import { matchRoute } from "./shims/routes-match";
import Login from "@/app/login/page";
import Dashboard from "@/app/(app)/dashboard/page";
import Siswa from "@/app/(app)/siswa/page";
import SiswaDetail from "@/app/(app)/siswa/[id]/page";
import Kasus from "@/app/(app)/kasus/page";
import KasusBaru from "@/app/(app)/kasus/baru/page";
import KasusDetail from "@/app/(app)/kasus/[id]/page";
import Analisis from "@/app/(app)/analisis/page";
import Rekomendasi from "@/app/(app)/rekomendasi/page";
import Layanan from "@/app/(app)/layanan/page";
import ProgramTahunan from "@/app/(app)/program-tahunan/page";
import ProgramSemester from "@/app/(app)/program-semester/page";
import RPL from "@/app/(app)/rpl/page";
import RPLDetail from "@/app/(app)/rpl/[id]/page";
import Jurnal from "@/app/(app)/jurnal/page";
import Monev from "@/app/(app)/monev/page";
import Laporan from "@/app/(app)/laporan/page";
import Kalender from "@/app/(app)/kalender/page";
import Arsip from "@/app/(app)/arsip/page";
import Rujukan from "@/app/(app)/rujukan/page";
import Pengaturan from "@/app/(app)/pengaturan/page";

const STATIC: Record<string, React.ComponentType> = {
  "/dashboard": Dashboard, "/siswa": Siswa, "/kasus": Kasus, "/analisis": Analisis, "/rekomendasi": Rekomendasi,
  "/layanan": Layanan, "/program-tahunan": ProgramTahunan, "/program-semester": ProgramSemester, "/rpl": RPL,
  "/jurnal": Jurnal, "/monev": Monev, "/laporan": Laporan, "/kalender": Kalender, "/arsip": Arsip,
  "/rujukan": Rujukan, "/pengaturan": Pengaturan,
};
const DYNAMIC: Record<string, React.ComponentType> = { "/kasus/baru": KasusBaru, "/kasus/:id": KasusDetail, "/siswa/:id": SiswaDetail, "/rpl/:id": RPLDetail };

function App() {
  const { path } = useLoc();
  React.useEffect(() => { if (path === "/" ) go("/dashboard", true); }, [path]);
  if (path === "/login") return <Login />;
  const m = matchRoute(path);
  const Page = STATIC[path] ?? (m ? DYNAMIC[m.pattern] : undefined);
  return <AppShell>{Page ? <React.Suspense><Page key={path} /></React.Suspense> : <p className="p-6">Halaman tidak ditemukan.</p>}</AppShell>;
}

createRoot(document.getElementById("root")!).render(
  <ThemeProvider><DataProvider><ConfirmProvider><App /><Toaster /></ConfirmProvider></DataProvider></ThemeProvider>,
);
