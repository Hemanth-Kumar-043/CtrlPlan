import type { Metadata } from "next";
import { PROJECT_NAME, PROJECT_TAGLINE } from "@/lib/constants";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { AuthModal } from "@/components/auth/AuthModal";
import { Navbar } from "@/components/layout/Navbar";
import { SmoothScrollProvider } from "@/components/providers/SmoothScrollProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: `${PROJECT_NAME} — Guided Action Plans for Complex Paperwork`,
  description: PROJECT_TAGLINE,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased transition-colors duration-200 selection:bg-sky-500/25 selection:text-sky-700 dark:bg-[#050814] dark:text-slate-100 dark:selection:text-sky-200">
        <ThemeProvider>
          <AuthProvider>
            <SmoothScrollProvider>
              <Navbar />
              {children}
              <AuthModal />
            </SmoothScrollProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
