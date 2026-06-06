import { createFileRoute } from "@tanstack/react-router";
import AdminPanel from "../pages/Admin";

export const Route = createFileRoute("/admin")({
  component: AdminPanel,
});
