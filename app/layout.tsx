import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { DataProvider } from "@/lib/data/store";
import { ThemeProvider, themeScript } from "@/components/theme";
import { ConfirmProvider } from "@/components/ui/confirm";
import { Toaster } from "@/components/ui/misc";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: "SIBIKA — Sistem Informasi Bimbingan dan Konseling Adaptif",
  description: "Catat, Analisis, Rencanakan, Layani, dan Evaluasi.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14284d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${inter.variable} font-sans`}>
        <ThemeProvider>
          <DataProvider>
            <ConfirmProvider>
              {children}
              <Toaster />
            </ConfirmProvider>
          </DataProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
