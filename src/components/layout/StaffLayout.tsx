import { Link, NavLink, Navigate, Outlet } from 'react-router-dom'
import { useStore } from '../../store/CaseStore'
import { Icon, type IconName } from '../Icon'
import { Badge, Logo } from '../ui'

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/staff', label: 'Dashboard', icon: 'grid', end: true },
  { to: '/staff/cases', label: 'Case queue', icon: 'file' },
  { to: '/staff/advocates', label: 'Advocates', icon: 'users' },
  { to: '/staff/clocks', label: 'Case clocks', icon: 'clock' },
  { to: '/staff/admin', label: 'Administration', icon: 'lock' },
]

export default function StaffLayout() {
  const { user, logout } = useStore()
  if (!user) return <Navigate to="/staff/login" replace />

  const item = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center gap-3 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors ${
      isActive ? 'bg-burgundy text-gold-light' : 'text-ink-soft hover:bg-sand-deep'
    }`

  return (
    <div className="flex min-h-screen flex-col">
      <header className="on-dark bg-burgundy">
        <div className="mx-auto flex h-[68px] max-w-[1400px] items-center justify-between gap-4 px-5">
          <Link to="/staff" aria-label="Staff dashboard"><Logo light /></Link>
          <div className="flex items-center gap-3">
            <div className="hidden text-right text-sm leading-tight sm:block">
              <p className="font-semibold text-sand">{user.name}</p>
              <p className="text-xs text-sand/70">{user.role}</p>
            </div>
            <Link to="/" className="hidden min-h-11 items-center rounded-lg border border-sand/30 px-3 text-sm font-semibold text-sand hover:border-sand md:inline-flex">
              Public site
            </Link>
            <button
              onClick={logout}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-sand/30 px-3 text-sm font-semibold text-sand hover:border-sand"
            >
              <Icon name="logout" size={18} /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1400px] flex-1 gap-6 px-5 py-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside>
          <nav aria-label="Staff" className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:border-r lg:border-line lg:pr-4">
            <p className="mb-2 hidden px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted lg:block">Workspace</p>
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={item}>
                <Icon name={n.icon} size={18} /> {n.label}
              </NavLink>
            ))}
            <div className="mt-4 hidden px-3 lg:block"><Badge tone="neutral">Sample data</Badge></div>
          </nav>
        </aside>
        <main className="min-w-0"><Outlet /></main>
      </div>
    </div>
  )
}