import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/login")({
  component: () => <div className="p-10 text-center text-gray-400">Página de Login (Vazia)</div>,
});
