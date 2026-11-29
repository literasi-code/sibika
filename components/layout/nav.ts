import {
  LayoutDashboard, Users, FileWarning, SearchCheck, Lightbulb, HandHeart, CalendarRange, CalendarDays, FileText,
  BookOpen, LineChart, FileBarChart, Calendar, Archive, Settings, Send,
} from "lucide-react";
import type { NavKey } from "@/lib/auth/permissions";

export const NAV: { key: NavKey; href: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "siswa", href: "/siswa", label: "Data Siswa", icon: Users },
  { key: "kasus", href: "/kasus", label: "Catatan Kasus", icon: FileWarning },
  { key: "analisis", href: "/analisis", label: "Analisis Kebutuhan", icon: SearchCheck },
  { key: "rekomendasi", href: "/rekomendasi", label: "Rekomendasi Layanan BK", icon: Lightbulb },
  { key: "layanan", href: "/layanan", label: "Pelaksanaan Layanan", icon: HandHeart },
  { key: "program-tahunan", href: "/program-tahunan", label: "Program Tahunan", icon: CalendarRange },
  { key: "program-semester", href: "/program-semester", label: "Program Semester", icon: CalendarDays },
  { key: "rpl", href: "/rpl", label: "Generator RPL", icon: FileText },
  { key: "jurnal", href: "/jurnal", label: "Jurnal Harian BK", icon: BookOpen },
  { key: "monev", href: "/monev", label: "Monitoring dan Evaluasi", icon: LineChart },
  { key: "laporan", href: "/laporan", label: "Laporan BK", icon: FileBarChart },
  { key: "kalender", href: "/kalender", label: "Kalender Kegiatan", icon: Calendar },
  { key: "arsip", href: "/arsip", label: "Arsip Dokumen", icon: Archive },
  { key: "rujukan", href: "/rujukan", label: "Rujukan Wali Kelas", icon: Send },
  { key: "pengaturan", href: "/pengaturan", label: "Pengaturan", icon: Settings },
];
