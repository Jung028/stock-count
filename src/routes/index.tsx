import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main className="p-4">
      <h1 className="text-xl font-semibold">Voice Stock Count</h1>
      <Link to="/count" className="text-blue-700 underline">
        Count stock
      </Link>
    </main>
  );
}
