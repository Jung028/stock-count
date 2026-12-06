import { Link, createFileRoute } from "@tanstack/react-router";
import { Field, inputClass } from "~/components/ui/controls";
import { mainAction } from "~/components/ui-classes";

export const Route = createFileRoute("/signin")({
  component: SignInPage,
});

function SignInPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-soft p-5">
      <div className="flex w-full max-w-[420px] animate-rise-in flex-col gap-4 rounded-[20px] border border-edge bg-white p-8">
        <div>
          <p className="text-eyebrow font-bold uppercase tracking-[0.12em] text-link">Stock Count</p>
          <h1 className="text-[40px] font-extrabold leading-tight text-ink">Sign in</h1>
          <p className="text-sub text-muted">Voice Stock Count</p>
        </div>
        <Field label="Email">
          <input className={inputClass} type="email" autoComplete="email" placeholder="you@yourshop.com" />
        </Field>
        <Field label="Password">
          <input className={inputClass} type="password" autoComplete="current-password" />
        </Field>
        <Link to="/" className={mainAction}>
          Sign in
        </Link>
        <p className="text-center text-hint text-muted">Prototype only. Sign-in is not built yet, so any details work.</p>
      </div>
    </main>
  );
}
