import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Icon } from "../Icon";
import { ButtonLink, Logo } from "../ui";

const LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/track", label: "Track a complaint" },
];

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-2 text-sm font-medium transition-colors hover:text-gold-light ${isActive ? "text-gold-light" : "text-sand/90"}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="on-dark bg-burgundy">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-5">
          <Link to="/" aria-label="ULINZI home">
            <Logo light />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
                {l.label}
              </NavLink>
            ))}
            <NavLink to="/staff" className={linkClass}>
              Staff sign in
            </NavLink>
            <ButtonLink to="/submit" className="ml-3">
              Submit a complaint
            </ButtonLink>
          </nav>

          <button
            className="grid h-11 w-11 place-items-center rounded-lg border border-sand/30 text-sand md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? "x" : "menu"} />
          </button>
        </div>

        {open && (
          <nav
            aria-label="Mobile"
            className="flex flex-col gap-1 border-t border-sand/15 px-5 pb-4 pt-2 md:hidden"
            onClick={() => setOpen(false)}
          >
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
                {l.label}
              </NavLink>
            ))}
            <NavLink to="/staff" className={linkClass}>
              Staff sign in
            </NavLink>
            <ButtonLink to="/submit" className="mt-2">
              Submit a complaint
            </ButtonLink>
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="on-dark bg-burgundy text-sand/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
          <Logo light />
          <p className="max-w-md sm:text-right">
            Independent prototype. Not affiliated with or endorsed by the
            Advocates Complaints Commission.
          </p>
        </div>
      </footer>
    </div>
  );
}
