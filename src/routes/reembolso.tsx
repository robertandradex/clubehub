import { createFileRoute } from "@tanstack/react-router";
import LegalPage from "../pages/Legal";

export const Route = createFileRoute("/reembolso")({
  component: () => <LegalPage kind="reembolso" />,
});
