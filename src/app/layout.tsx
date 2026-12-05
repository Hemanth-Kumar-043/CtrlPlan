import type { Metadata } from "next";
import { PROJECT_NAME, PROJECT_TAGLINE } from "@/lib/constants";
import { SmoothScrollProvider } from "@/components/providers/SmoothScrollProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: `${PROJECT_NAME} — State-Aware Civic Dependency Orchestrator`,
  description: PROJECT_TAGLINE,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#050814] font-sans text-slate-100 antialiased selection:bg-sky-500/30 selection:text-sky-200">
        <SmoothScrollProvider>{children}</SmoothScrollProvider>
      </body>
    </html>
  );
}
