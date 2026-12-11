import { createFileRoute, redirect } from "@tanstack/react-router";
import AdminPanel from "../pages/Admin";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/admin")({
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      throw redirect({
        to: "/login",
      });
    }
  },
  component: AdminPanel,
});
