import { createFileRoute } from "@tanstack/react-router";
import LegalPage from "../pages/Legal";

export const Route = createFileRoute("/privacidade")({
  component: () => <LegalPage kind="privacidade" />,
});
