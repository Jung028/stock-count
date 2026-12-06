import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { NavShell } from "~/components/nav-shell";
import { mainAction, outlinedAction } from "~/components/ui-classes";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  async function retry() {
    reset();
    await router.invalidate();
  }

  return (
    <NavShell>
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
        <header className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-bad-text">Problem</p>
          <h1 className="text-title font-extrabold text-ink">This didn't load</h1>
          <p className="text-sub text-muted">Nothing was changed. Try again, or go back home.</p>
        </header>
        <div className="flex flex-col gap-1 rounded-2xl border-2 border-bad-text bg-bad-bg p-4">
          <p className="text-label font-bold text-bad-text">What went wrong</p>
          <p className="text-hint break-words text-bad-text">
            {error instanceof Error ? error.message : "Something unexpected happened."}
          </p>
        </div>
        <button type="button" className={mainAction} onClick={retry}>
          Try again
        </button>
        <Link to="/" className={outlinedAction}>
          Go home
        </Link>
      </main>
    </NavShell>
  );
}

export function RouteNotFound() {
  return (
    <NavShell>
      <main className="mx-auto flex min-h-screen max-w-sm flex-col gap-4 p-6">
        <header className="flex flex-col gap-1">
          <p className="text-eyebrow font-bold uppercase tracking-wide text-link">Not found</p>
          <h1 className="text-title font-extrabold text-ink">No screen here</h1>
          <p className="text-sub text-muted">This link doesn't go anywhere in the app.</p>
        </header>
        <Link to="/" className={mainAction}>
          Go home
        </Link>
      </main>
    </NavShell>
  );
}
