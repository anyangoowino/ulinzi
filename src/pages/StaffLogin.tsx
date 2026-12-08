import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import { Button, Field, inputClass, Logo } from "../components/ui";
import { staffAccounts } from "../data/staff";
import { useStore } from "../store/CaseStore";

export default function StaffLogin() {
  const { user, login } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  if (user) return <Navigate to="/staff" replace />;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (login(email, password)) {
      navigate("/staff");
    } else {
      setError("Incorrect email or password.");
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="on-dark relative hidden flex-col justify-between bg-burgundy p-10 text-sand lg:flex">
        <Link to="/" aria-label="ULINZI home">
          <Logo light />
        </Link>
        <div>
          <h1 className="max-w-md text-5xl text-sand">
            Every complaint, followed to its end.
          </h1>
          <p className="mt-4 max-w-md text-sand/80">
            The case workspace for officers, supervisors and auditors:
            assignments, deadlines, evidence and a complete record of every
            action.
          </p>
        </div>
        <p className="text-sm text-sand/60">
          Independent prototype. Not affiliated with the Advocates Complaints
          Commission.
        </p>
      </div>

      <div className="grid place-items-center bg-sand px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="on-dark mb-8 flex justify-center rounded-2xl bg-burgundy p-5 lg:hidden">
            <Logo light />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-ink">
            Staff workspace
          </p>
          <h2 className="mt-1 text-4xl">Sign in</h2>
          <p className="mb-6 mt-2 text-muted">
            Use your work email and password.
          </p>

          <form onSubmit={submit} noValidate>
            <Field label="Email">
              <input
                className={inputClass}
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                required
              />
            </Field>
            <Field label="Password" error={error}>
              <input
                className={inputClass}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                required
              />
            </Field>
            <Button type="submit" className="w-full">
              Sign in
            </Button>
          </form>

          <details className="mt-6 rounded-xl border border-line bg-card px-4 py-1 text-sm">
            <summary className="min-h-11 py-3 font-semibold text-ink">
              Evaluator access
            </summary>
            <div className="pb-4 text-muted">
              <p>
                Accounts for reviewing the workspace. Password for all:{" "}
                <strong className="text-ink">Ulinzi#2026</strong>
              </p>
              <ul className="mt-2 space-y-1">
                {staffAccounts.map((a) => (
                  <li key={a.email} className="flex items-start gap-2">
                    <Icon name="check" size={14} className="mt-1 text-burgundy" />
                    <span>
                      <strong className="text-ink">{a.email}</strong> · {a.role}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </details>

          <p className="mt-6 text-center text-sm">
            <Link to="/" className="font-semibold text-gold-ink underline">
              Back to the public site
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
