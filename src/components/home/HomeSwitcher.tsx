"use client";

import { Compass } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { LandingClient } from "@/components/landing/LandingClient";
import { UserDashboard } from "@/components/dashboard/UserDashboard";

/**
 * "/" shows the marketing landing for visitors and the Home Dashboard for signed-in users.
 * While the session is resolving we render a neutral splash so neither view flashes.
 */
export function HomeSwitcher() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#050814]">
        <Compass className="h-8 w-8 animate-pulse text-sky-500" />
      </div>
    );
  }

  return user ? <UserDashboard /> : <LandingClient />;
}
