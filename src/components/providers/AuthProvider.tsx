"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface AppUser {
  id: string;
  email: string;
  name: string;
  provider: "supabase" | "local";
}

export type AuthMode = "signin" | "signup";

interface AuthContextValue {
  user: AppUser | null;
  isLoading: boolean;
  isAuthModalOpen: boolean;
  authMode: AuthMode;
  openAuthModal: (mode?: AuthMode) => void;
  closeAuthModal: () => void;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ error?: string; notice?: string }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: false,
  isAuthModalOpen: false,
  authMode: "signin",
  openAuthModal: () => {},
  closeAuthModal: () => {},
  signIn: async () => ({}),
  signUp: async () => ({}),
  signInWithGoogle: async () => ({}),
  signOut: async () => {},
});

const LOCAL_AUTH_KEY = "ctrlplan_user_session";

function deriveNameFromEmail(email: string): string {
  const prefix = email.split("@")[0] || "Member";
  return prefix
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("signin");

  useEffect(() => {
    const supabase = getSupabaseClient();

    if (supabase) {
      supabase.auth
        .getSession()
        .then(({ data }) => {
          const sUser = data.session?.user;
          if (sUser?.email) {
            setUser({
              id: sUser.id,
              email: sUser.email,
              name:
                (sUser.user_metadata?.full_name as string) ||
                deriveNameFromEmail(sUser.email),
              provider: "supabase",
            });
          }
        })
        .finally(() => setIsLoading(false));

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        const sUser = session?.user;
        if (sUser?.email) {
          setUser({
            id: sUser.id,
            email: sUser.email,
            name:
              (sUser.user_metadata?.full_name as string) ||
              deriveNameFromEmail(sUser.email),
            provider: "supabase",
          });
        } else {
          setUser(null);
        }
      });

      return () => subscription.unsubscribe();
    }

    // Local session fallback when Supabase keys are not yet configured
    try {
      const saved = window.localStorage.getItem(LOCAL_AUTH_KEY);
      if (saved) {
        setUser(JSON.parse(saved) as AppUser);
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      return { error: "Please enter a valid email address." };
    }
    if (password.length < 6) {
      return { error: "Password must be at least 6 characters." };
    }

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient()!;
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (error) return { error: error.message };
      setIsAuthModalOpen(false);
      return {};
    }

    const localUser: AppUser = {
      id: `local-${Date.now().toString(36)}`,
      email: trimmedEmail,
      name: deriveNameFromEmail(trimmedEmail),
      provider: "local",
    };
    window.localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(localUser));
    setUser(localUser);
    setIsAuthModalOpen(false);
    return {};
  }, []);

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const trimmedEmail = email.trim().toLowerCase();
      const trimmedName = name.trim() || deriveNameFromEmail(trimmedEmail);
      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        return { error: "Please enter a valid email address." };
      }
      if (password.length < 6) {
        return { error: "Password must be at least 6 characters." };
      }

      if (isSupabaseConfigured()) {
        const supabase = getSupabaseClient()!;
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: { full_name: trimmedName },
          },
        });
        if (error) return { error: error.message };
        if (!data.session) {
          return {
            notice:
              "Account created! Check your email to confirm your address before signing in.",
          };
        }
        setIsAuthModalOpen(false);
        return {};
      }

      const localUser: AppUser = {
        id: `local-${Date.now().toString(36)}`,
        email: trimmedEmail,
        name: trimmedName,
        provider: "local",
      };
      window.localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(localUser));
      setUser(localUser);
      setIsAuthModalOpen(false);
      return {};
    },
    []
  );

  const signInWithGoogle = useCallback(async () => {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient()!;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
      // On success the browser redirects to Google, so there is nothing else to do.
      return error ? { error: error.message } : {};
    }

    // No Supabase keys yet: mirror the local email fallback with a demo session.
    const localUser: AppUser = {
      id: `local-${Date.now().toString(36)}`,
      email: "demo.user@gmail.com",
      name: "Demo User",
      provider: "local",
    };
    window.localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(localUser));
    setUser(localUser);
    setIsAuthModalOpen(false);
    return {};
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    window.localStorage.removeItem(LOCAL_AUTH_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthModalOpen,
        authMode,
        // Called as onClick={openAuthModal} in places, so only accept the literal "signup".
        openAuthModal: (mode) => {
          setAuthMode(mode === "signup" ? "signup" : "signin");
          setIsAuthModalOpen(true);
        },
        closeAuthModal: () => setIsAuthModalOpen(false),
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
