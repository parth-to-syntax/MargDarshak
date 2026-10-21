import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Route, ShieldCheck, Siren } from 'lucide-react'
import { Button } from '../components/ui/button'
import { API_BASE_URL } from '../config.js'
import ArchitectureDiagram from '../components/ArchitectureDiagram.jsx'
import MapView from '../components/Map.jsx'

export default function LandingPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: 'admin', password: 'admin123' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('kicked') === 'true') {
      setError("You've been logged out because your account was accessed from another location.")
    }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Login failed')
      localStorage.setItem('MARGDARSHAK_USER', JSON.stringify(data.user))
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }
  const fastLogin = async (username, password) => {
    setError('')
    setLoading(true)
    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Login failed')
      localStorage.setItem('MARGDARSHAK_USER', JSON.stringify(data.user))
      navigate('/dashboard')
    } catch (err) {
      setError(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div 
      className="relative min-h-screen overflow-hidden text-stone-900 font-sans"
      style={{ 
        backgroundImage: "url('/map-bg.jpg')", 
        backgroundSize: 'cover', 
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed'
      }}
    >
      <div className="absolute inset-0 bg-[#fdfbf7]/70 backdrop-blur-[2px]"></div>
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 py-8">
        <header className="flex items-center justify-between rounded-2xl border border-orange-900/10 bg-[#faf7f2]/90 px-6 py-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl sm:px-8 transition-all">
          <div className="flex items-center gap-3 text-3xl font-bold tracking-tight text-orange-600">
            <svg width="36" height="36" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="logo-grad2" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#ea580c" />
                  <stop offset="1" stopColor="#fb923c" />
                </linearGradient>
              </defs>
              <rect width="32" height="32" rx="8" fill="url(#logo-grad2)" fillOpacity="0.15"/>
              <path d="M16 6L26 11V21L16 26L6 21V11L16 6Z" stroke="url(#logo-grad2)" strokeWidth="2.5" strokeLinejoin="round"/>
              <path d="M16 14L22 17.5M16 14L10 17.5M16 14V22" stroke="url(#logo-grad2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="16" cy="14" r="2.5" fill="#ea580c"/>
              <circle cx="10" cy="17.5" r="1.5" fill="#fb923c"/>
              <circle cx="22" cy="17.5" r="1.5" fill="#fb923c"/>
            </svg>
            MargDarshak
          </div>
          <div className="text-sm font-semibold tracking-wide text-stone-500 uppercase">Secure operations access</div>
        </header>

        <section className="relative grid flex-1 items-center gap-10 py-12 lg:grid-cols-[1.0fr_0.9fr] lg:py-16">
          <div className="max-w-2xl rounded-3xl border border-orange-900/10 bg-[#faf7f2]/95 p-10 shadow-[0_8px_40px_rgb(0,0,0,0.06)] backdrop-blur-xl transition-all">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-orange-600">Login</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight text-stone-800">Access the traffic command workspace.</h1>
            <p className="mt-4 text-lg text-stone-600">Use your secure officer or admin account to manage simulation playback, incidents, and alerts.</p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-700">Username</label>
                <input
                  className="w-full rounded-lg border border-stone-300 bg-white/50 px-3 py-2 shadow-sm outline-none ring-0 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-700">Password</label>
                <input
                  type="password"
                  className="w-full rounded-lg border border-stone-300 bg-white/50 px-3 py-2 shadow-sm outline-none ring-0 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              {error ? <p className="text-sm text-red-600">{error}</p> : null}
              <Button type="submit" className="w-full bg-orange-600 text-white hover:bg-orange-700" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button 
                type="button"
                onClick={() => fastLogin('admin', 'admin123')}
                disabled={loading}
                className="flex-1 rounded-lg border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm font-semibold text-orange-800 transition-colors hover:bg-orange-100 hover:border-orange-300"
              >
                Login as Admin
              </button>
              <button 
                type="button"
                onClick={() => fastLogin('officer', 'officer123')}
                disabled={loading}
                className="flex-1 rounded-lg border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm font-semibold text-orange-800 transition-colors hover:bg-orange-100 hover:border-orange-300"
              >
                Login as Officer
              </button>
            </div>
          </div>

          <div className="hidden lg:block h-full">
            <div className="relative h-full min-h-[440px] overflow-hidden rounded-3xl border border-orange-900/10 shadow-[0_8px_40px_rgb(0,0,0,0.12)] transition-all hover:shadow-[0_12px_50px_rgb(0,0,0,0.15)] hover:border-orange-900/20">
              <div className="absolute inset-0 z-0">
                <MapView segments={[]} incidents={[]} facilities={[]} />
              </div>
              
              <div className="pointer-events-none absolute bottom-5 left-5 right-5 z-[2000] flex items-center justify-between rounded-2xl border border-white/40 bg-white/70 p-4 shadow-lg backdrop-blur-md">
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-orange-600">Gandhinagar, GJ</div>
                  <div className="mt-1 text-sm font-semibold text-stone-800">Command Center Zone</div>
                </div>
                <div className="flex items-center gap-2 rounded-full bg-orange-100 px-3 py-1.5 border border-orange-200">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-500 opacity-75"></span>
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-orange-600"></span>
                  </span>
                  <span className="text-[10px] font-bold tracking-wider text-orange-700">ONLINE</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Architecture Diagram ── */}
        <ArchitectureDiagram />

        <section className="grid gap-6 sm:grid-cols-2 mt-12 mb-8">
          <article className="group overflow-hidden rounded-2xl border border-orange-900/10 bg-[#faf7f2]/95 p-6 shadow-[0_4px_20px_rgb(0,0,0,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_30px_rgb(0,0,0,0.08)] hover:border-orange-300">
            <div className="p-4">
              <div className="mb-4 inline-flex rounded-xl bg-orange-100 p-3 text-orange-600 transition-colors group-hover:bg-orange-600 group-hover:text-white">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold text-stone-800 tracking-tight">Incident Intelligence</h2>
              <p className="mt-3 text-base leading-relaxed text-stone-600">AI narratives and action plans generated from live simulation context.</p>
            </div>
          </article>

          <article className="group overflow-hidden rounded-2xl border border-orange-900/10 bg-[#faf7f2]/95 p-6 shadow-[0_4px_20px_rgb(0,0,0,0.04)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_12px_30px_rgb(0,0,0,0.08)] hover:border-orange-300">
            <div className="p-4">
              <div className="mb-4 inline-flex rounded-xl bg-orange-100 p-3 text-orange-600 transition-colors group-hover:bg-orange-600 group-hover:text-white">
                <Siren className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold text-stone-800 tracking-tight">Role-Based Access</h2>
              <p className="mt-3 text-base leading-relaxed text-stone-600">Admin controls user creation while officers focus on incidents and responses.</p>
            </div>
          </article>
        </section>
      </div>
    </div>
  )
}
