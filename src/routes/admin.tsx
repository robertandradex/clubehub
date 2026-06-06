import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin")({
  component: () => <div className="p-10 text-center text-gray-400">Página Admin (Vazia)</div>,
});
