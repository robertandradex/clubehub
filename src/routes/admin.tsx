import { createFileRoute, redirect } from "@tanstack/react-router";
import AdminPanel from "../pages/Admin";
import { supabase, isAdminRole } from "../lib/supabase";

export const Route = createFileRoute("/admin")({
  // Defense in depth for client-side navigation. The authoritative gate is
  // server-side in src/server.ts, which blocks unauthenticated SSR of /admin.
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      throw redirect({ to: "/login" });
    }
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", session.user.id)
      .single();
    if (error || !isAdminRole(profile?.role)) {
      await supabase.auth.signOut();
      throw redirect({ to: "/login" });
    }
  },
  component: AdminPanel,
});
