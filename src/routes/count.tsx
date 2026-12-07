import { createFileRoute, redirect } from "@tanstack/react-router";

// The count screen is now a dialog over Home, as in the Voice Stock Prototype.
export const Route = createFileRoute("/count")({
  beforeLoad: () => {
    throw redirect({ href: "/?flow=count" });
  },
});
