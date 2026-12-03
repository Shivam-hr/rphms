import { Bell, LogOut, HeartPulse, CalendarDays } from 'lucide-react'
import { supabase } from '../supabase'
import { Avatar } from './ui'
import InstallPush from './InstallPush.jsx'

export default function Shell({ profile, nav, view, setView, alertCount, live, children }) {
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const current = nav.find((n) => n.key === view)
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="logo">
          <span className="logo-mark"><HeartPulse size={20} /></span>
          <div><div className="logo-name">RPHMS</div><div className="logo-sub">Remote patient monitoring</div></div>
        </div>
        <nav className="nav">
          {nav.map((n) => (
            <button key={n.key} className={`nav-item ${view === n.key ? 'active' : ''}`} onClick={() => setView(n.key)}>
              <n.icon size={18} /><span>{n.label}</span>
              {n.badge > 0 && <em className="nav-badge">{n.badge > 99 ? '99+' : n.badge}</em>}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          {live !== undefined && (
            <div className={`status-card ${live ? 'on' : ''}`}>
              <span className="dot" />{live ? 'Live monitoring' : 'Connecting…'}
              <small>Readings arrive over a WebSocket</small>
            </div>
          )}
          <div className="user-card">
            <Avatar name={profile.full_name} />
            <div className="user-meta"><b>{profile.full_name || 'User'}</b><small>{profile.role}</small></div>
            <button className="icon-btn" title="Sign out" onClick={() => supabase.auth.signOut()}><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="page-title">{current?.label}</div>
          <div className="top-right">
            <div className="date-chip"><CalendarDays size={16} />{today}</div>
            {alertCount !== undefined && (
              <button className="icon-btn bell" title="Abnormal readings (last 24 h)" onClick={() => setView('alerts')}>
                <Bell size={18} />{alertCount > 0 && <span className="bell-count">{alertCount > 99 ? '99+' : alertCount}</span>}
              </button>
            )}
          </div>
        </header>
        <div className="content">
          <InstallPush profile={profile} />
          {children}
        </div>
      </div>
    </div>
  )
}
