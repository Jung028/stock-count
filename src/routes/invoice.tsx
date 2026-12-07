import { createFileRoute, redirect } from "@tanstack/react-router";

// The invoice screen is now a dialog over Home, as in the Voice Stock Prototype.
export const Route = createFileRoute("/invoice")({
  beforeLoad: () => {
    throw redirect({ href: "/?flow=invoice" });
  },
});
