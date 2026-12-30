import { createFileRoute } from "@tanstack/react-router";
import LegalPage from "../pages/Legal";

export const Route = createFileRoute("/termos")({
  component: () => <LegalPage kind="termos" />,
});
