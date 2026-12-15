import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { demoProfiles } from "@/data/demo";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { Profile, Role } from "@/types";

interface AuthContextValue {
  profile: Profile;
  loading: boolean;
  isDemo: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  switchDemoRole: (role: Role) => void;
  switchDemoProfile: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile>(demoProfiles[0]!);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const loadProfile = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      setLoading(false);
      return;
    }
    const user = userData.user;
    const [{ data: profileRow, error: profileError }, { data: roleRow, error: roleError }] =
      await Promise.all([
        supabase.from("profiles").select("id, full_name, phone, specialty").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle(),
      ]);
    if (profileError || roleError || !profileRow || !roleRow) {
      setLoading(false);
      throw new Error("La cuenta no tiene un perfil y un rol configurados.");
    }
    setProfile({
      id: user.id,
      fullName: profileRow.full_name,
      email: user.email ?? "",
      phone: profileRow.phone ?? "",
      specialty: profileRow.specialty ?? undefined,
      role: roleRow.role,
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      const savedId = window.localStorage.getItem("sudestada-demo-profile");
      const savedProfile = demoProfiles.find((item) => item.id === savedId);
      if (savedProfile) setProfile(savedProfile);
      return;
    }
    void loadProfile().catch(() => setLoading(false));
    const { data: listener } = supabase!.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        window.setTimeout(() => void loadProfile().catch(() => setLoading(false)), 0);
      }
      if (event === "SIGNED_OUT") setLoading(false);
    });
    return () => listener.subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await loadProfile();
      await navigate({ to: "/inicio" });
    },
    [loadProfile, navigate],
  );

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }, [navigate]);

  const switchDemoProfile = useCallback((id: string) => {
    if (isSupabaseConfigured) return;
    const next = demoProfiles.find((item) => item.id === id);
    if (!next) return;
    setProfile(next);
    window.localStorage.setItem("sudestada-demo-profile", id);
  }, []);
  const switchDemoRole = useCallback(
    (role: Role) => {
      const next = demoProfiles.find((item) => item.role === role);
      if (next) switchDemoProfile(next.id);
    },
    [switchDemoProfile],
  );

  const value = useMemo(
    () => ({ profile, loading, isDemo: !isSupabaseConfigured, signIn, signOut, switchDemoRole, switchDemoProfile }),
    [profile, loading, signIn, signOut, switchDemoRole, switchDemoProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return context;
}
