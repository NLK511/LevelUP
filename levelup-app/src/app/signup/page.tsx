import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { signupAction } from "@/app/actions";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }

  const { error } = await searchParams;

  return (
    <div className="auth-shell">
      <div className="auth-card stack">
        <div>
          <div className="badge info">LevelUP · Agile Lab</div>
          <h1 className="section-title">Create account</h1>
          <p className="muted">Create a local account for internal use.</p>
        </div>

        {error ? <div className="badge danger">{error}</div> : null}

        <form action={signupAction} className="stack">
          <div className="field">
            <label htmlFor="name">Name</label>
            <input className="input" id="name" name="name" required />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input className="input" id="email" name="email" type="email" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input className="input" id="password" name="password" type="password" minLength={8} required />
          </div>
          <div className="field">
            <label htmlFor="confirmPassword">Confirm password</label>
            <input className="input" id="confirmPassword" name="confirmPassword" type="password" minLength={8} required />
          </div>
          <button className="button" type="submit">
            Create account
          </button>
        </form>

        <p className="muted">
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
