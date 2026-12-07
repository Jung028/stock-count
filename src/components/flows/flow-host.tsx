import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";

export type FlowKey = "count" | "count-manual" | "invoice" | "invoice-manual" | "sale" | "order" | "import" | "menu-add" | "scan";

export interface FlowRequest {
  key: FlowKey;
  /** Order: the supplier to start with. Import: the menu items to edit. */
  supplier?: string;
  editIds?: number[];
}

type OpenFlow = (request: FlowRequest | FlowKey) => void;

const FlowContext = createContext<OpenFlow>(() => {});

const CountFlow = lazy(() => import("./count-flow"));
const InvoiceFlow = lazy(() => import("./invoice-flow"));
const SaleFlow = lazy(() => import("./sale-flow"));
const OrderFlow = lazy(() => import("./order-flow"));
const ImportFlow = lazy(() => import("./import-flow"));
const ScanFlow = lazy(() => import("./scan-flow"));

export const FLOW_KEYS: FlowKey[] = ["count", "count-manual", "invoice", "invoice-manual", "sale", "order", "import", "menu-add", "scan"];

/** Holds the one dialog flow that is open (count, invoice, sale, order, menu import, scan). */
export function FlowProvider({ children }: { children: ReactNode }) {
  const [flow, setFlow] = useState<FlowRequest | null>(null);
  const router = useRouter();
  const open = useCallback<OpenFlow>((request) => setFlow(typeof request === "string" ? { key: request } : request), []);
  const close = useCallback(() => setFlow(null), []);
  /** After a flow saves: reload every screen's data, then close. */
  const done = useCallback(async () => {
    setFlow(null);
    await router.invalidate();
  }, [router]);

  // Old links (/count, /invoice, /log-sale) land on Home with ?flow=… : open it, then tidy the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    const key = url.searchParams.get("flow") as FlowKey | null;
    if (key && FLOW_KEYS.includes(key)) {
      setFlow({ key });
      url.searchParams.delete("flow");
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
    }
  }, []);

  const props = { request: flow!, onClose: close, onDone: done, openFlow: open };
  return (
    <FlowContext.Provider value={open}>
      {children}
      {flow && (
        <Suspense fallback={null}>
          {(flow.key === "count" || flow.key === "count-manual") && <CountFlow {...props} />}
          {(flow.key === "invoice" || flow.key === "invoice-manual") && <InvoiceFlow {...props} />}
          {flow.key === "sale" && <SaleFlow {...props} />}
          {flow.key === "order" && <OrderFlow {...props} />}
          {(flow.key === "import" || flow.key === "menu-add") && <ImportFlow {...props} />}
          {flow.key === "scan" && <ScanFlow {...props} />}
        </Suspense>
      )}
    </FlowContext.Provider>
  );
}

export interface FlowProps {
  request: FlowRequest;
  onClose: () => void;
  /** Call after saving: closes the flow and reloads the data on screen. */
  onDone: () => Promise<void>;
  openFlow: OpenFlow;
}

export function useOpenFlow(): OpenFlow {
  return useContext(FlowContext);
}
