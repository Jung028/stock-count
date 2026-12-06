import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main className="p-4">
      <h1 className="text-xl font-semibold">Voice Stock Count</h1>
      <nav className="mt-2 flex flex-col gap-2">
        <Link to="/count" className="text-blue-700 underline">
          Count stock
        </Link>
        <Link to="/invoice" className="text-blue-700 underline">
          Add invoice
        </Link>
        <Link to="/menu" className="text-blue-700 underline">
          Menu
        </Link>
        <Link to="/log-sale" className="text-blue-700 underline">
          Log a sale
        </Link>
        <Link to="/low-stock" className="text-blue-700 underline">
          Low stock
        </Link>
        <Link to="/orders" className="text-blue-700 underline">
          Orders
        </Link>
      </nav>
    </main>
  );
}
