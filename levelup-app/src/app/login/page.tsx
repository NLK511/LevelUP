import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { loginAction } from "@/app/actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }

  const { error } = await searchParams;
  const microsoftEnabled = Boolean(
    process.env.AUTH_MICROSOFT_ENTRA_ID_ID && process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
  );

  async function microsoftLogin() {
    "use server";
    await signIn("microsoft-entra-id", { redirectTo: "/dashboard" });
  }

  return (
    <div className="auth-shell">
      <div className="auth-card stack">
        <div>
          <div className="badge info">LevelUP · Agile Lab</div>
          <h1 className="section-title">Sign in</h1>
          <p className="muted">Use your local account or Microsoft SSO if configured.</p>
        </div>

        {error ? <div className="badge danger">{error}</div> : null}

        <form action={loginAction} className="stack">
          <div className="field">
            <label htmlFor="email">Email</label>
            <input className="input" id="email" name="email" type="email" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input className="input" id="password" name="password" type="password" minLength={8} required />
          </div>
          <button className="button" type="submit">
            Sign in
          </button>
        </form>

        {microsoftEnabled ? (
          <form action={microsoftLogin}>
            <button className="button-secondary" type="submit">
              Continue with Microsoft
            </button>
          </form>
        ) : null}

        <p className="muted">
          No account yet? <Link href="/signup">Create one</Link>
        </p>
      </div>
    </div>
  );
}
