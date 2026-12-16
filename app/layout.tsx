import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ViewportLock } from "@/components/viewport-lock";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

const themeBoot = `try{var t=localStorage.getItem("lucent-theme");var a=localStorage.getItem("lucent-accent")||"iris";var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.dataset.theme=d?"dark":"light";r.dataset.accent=a;var w=Number(localStorage.getItem("lucent-sidebar-w"));if(w>=220&&w<=420)r.style.setProperty("--sidebar-w",w+"px");if(localStorage.getItem("lucent-sidebar-collapsed")==="1")r.dataset.sidebar="closed";}catch(e){}`;

export const metadata: Metadata = {
  title: "Lucent",
  description: "A fast, local-first chat interface for rich model output.",
  applicationName: "Lucent",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f3ef" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e11" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body>
        <ViewportLock />
        {children}
      </body>
    </html>
  );
}
