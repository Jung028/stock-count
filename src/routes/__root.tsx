import { useEffect, type ReactNode } from "react";
import { Outlet, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { list } from "~/features/stock/infrastructure/stock-item-repository";
import { onHand, latestDeliveryDates } from "~/features/stock/infrastructure/movement-repository";
import { latestOrderMarks } from "~/features/orders/infrastructure/order-mark-repository";
import { list as listSuppliers } from "~/features/orders/infrastructure/supplier-repository";
import { getLowStock } from "~/features/orders/application/get-low-stock";
import { buildOrders } from "~/features/orders/application/build-orders";
import { navBadgeCounts } from "~/components/nav-badge-counts";
import { ToastProvider } from "~/components/ui/toast";
import { FlowProvider } from "~/components/flows/flow-host";
import "../styles.css";

// Fails soft: a throw here would replace the whole document; the screen's own loader reports the real error.
const navBadgesServerFn = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const low = await getLowStock(list, onHand, latestOrderMarks, latestDeliveryDates);
    const orders = await buildOrders(() => Promise.resolve(low), listSuppliers);
    return navBadgeCounts(low, orders);
  } catch {
    return null;
  }
});

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#ffffff" },
      { title: "Voice Stock Count" },
    ],
    links: [
      {
        rel: "icon",
        href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230A0A0A'/%3E%3Crect x='13' y='7' width='6' height='12' rx='3' fill='white'/%3E%3Cpath d='M9 15a7 7 0 0 0 14 0M16 22v3' stroke='white' stroke-width='2' fill='none' stroke-linecap='round'/%3E%3C/svg%3E",
      },
    ],
  }),
  loader: () => navBadgesServerFn(),
  component: RootComponent,
});

function RootComponent() {
  // Marks the page as interactive, so automated checks wait for React before they click.
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);
  return (
    <RootDocument>
      <ToastProvider>
        <FlowProvider>
          <Outlet />
        </FlowProvider>
      </ToastProvider>
    </RootDocument>
  );
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
