import { useState, useEffect } from 'react'
import { NavLink, Link } from 'react-router-dom'
import ProfileSettings from './ProfileSettings.jsx'

export default function Navbar({ feedActive }) {
  const [systemTime, setSystemTime] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour12: false })
  )

  useEffect(() => {
    const interval = setInterval(() => {
      setSystemTime(new Date().toLocaleTimeString('en-US', { hour12: false }))
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <nav className="navbar relative z-[9000] overflow-visible">
      <div className="nav-brand cursor-default">
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="logo-grad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop stopColor="#ea580c" />
              <stop offset="1" stopColor="#fb923c" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="8" fill="url(#logo-grad)" fillOpacity="0.15"/>
          <path d="M16 6L26 11V21L16 26L6 21V11L16 6Z" stroke="url(#logo-grad)" strokeWidth="2.5" strokeLinejoin="round"/>
          <path d="M16 14L22 17.5M16 14L10 17.5M16 14V22" stroke="url(#logo-grad)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="16" cy="14" r="2.5" fill="#ea580c"/>
          <circle cx="10" cy="17.5" r="1.5" fill="#fb923c"/>
          <circle cx="22" cy="17.5" r="1.5" fill="#fb923c"/>
        </svg>
        MargDarshak
        <span className="city">| Gandhinagar</span>
      </div>

      <div className="nav-links">
        <NavLink to="/dashboard" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          DASHBOARD
        </NavLink>
        <NavLink to="/incidents" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          INCIDENTS
        </NavLink>
        <NavLink to="/alerts" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          ALERTS
        </NavLink>
        <NavLink to="/insights" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          INSIGHTS
        </NavLink>
        <NavLink to="/radio" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          RADIO
        </NavLink>
      </div>

      <div className="nav-right relative z-[9001] overflow-visible">
        <span style={{ display:'flex', alignItems:'center', gap:6 }}>
          <span className={`dot ${feedActive ? 'dot-green' : 'dot-red'}`}></span>
          {feedActive ? 'FEED ACTIVE' : 'FEED OFFLINE'}
        </span>
        <span className="nav-clock mono">{systemTime}</span>
        <ProfileSettings />
      </div>
    </nav>
  )
}