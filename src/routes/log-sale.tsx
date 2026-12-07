import { createFileRoute, redirect } from "@tanstack/react-router";

// The log sale screen is now a dialog over Home, as in the Voice Stock Prototype.
export const Route = createFileRoute("/log-sale")({
  beforeLoad: () => {
    throw redirect({ href: "/?flow=sale" });
  },
});
