import { createFileRoute } from "@tanstack/react-router";
import SmartExpositorPage from "../pages/SmartExpositor";

export const Route = createFileRoute("/e/$expId")({
  component: SmartExpositorPage,
});
