import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, Siren } from 'lucide-react'
import { Button } from '../components/ui/button'
import { API_BASE_URL } from '../config.js'
import ArchitectureDiagram from '../components/ArchitectureDiagram.jsx'
import MapView from '../components/Map.jsx'
import BrandMark from '../components/BrandMark.jsx'
import TiltCard from '../components/TiltCard.jsx'
import CustomCursor from '../components/CustomCursor.jsx'
import Hyperspeed from '../components/Hyperspeed.jsx'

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
    <div className="relative min-h-screen bg-[#090d10] text-slate-100 font-sans antialiased">
      <div className="fixed inset-0 z-0">
        <Hyperspeed
          curve="winding"
          curvature={1}
          speed={1}
          boost={3}
          fov={90}
          boostFov={130}
          lanes={3}
          roadWidth={10}
          medianWidth={2}
          density={40}
          trailLength={1}
          lightSize={1}
          poles={20}
          dust={100}
          glow={0.6}
          reflections={0.5}
          roadOpacity={0.12}
          steer={0.35}
          tailColors={['#d856bf', '#6750a2', '#c247ac']}
          headColors={['#10b981', '#03b3c3', '#0e5ea5']}
          poleColors={['#10b981']}
          interactive
        />
      </div>
      <CustomCursor />
      <div className="relative z-10">
      <div className="mx-auto flex w-full max-w-[1020px] flex-col px-6 py-7">
        {/* Header */}
        <header className="flex items-center justify-between rounded-2xl border border-white/15 bg-white/[0.03] px-6 py-3.5 backdrop-blur-xl shadow-lg">
          <div className="flex items-center gap-3 text-xl font-bold tracking-tight text-slate-100">
            <BrandMark size={30} />
            MargDarshak
          </div>
          <div className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
            Secure operations access
          </div>
        </header>

        {/* Original 2-Column Hero: Login (Left) + Map (Right), slightly less wide */}
        <section className="grid items-stretch gap-8 py-10 lg:grid-cols-[1fr_0.9fr]">
          <TiltCard className="rounded-3xl border border-white/15 bg-white/[0.04] p-8 shadow-2xl backdrop-blur-xl">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-emerald-400">Login</p>
            <h1 className="mt-3 text-2xl font-semibold leading-tight text-slate-100">
              Access the traffic command workspace.
            </h1>
            <p className="mt-2.5 text-sm text-slate-400">
              Use your secure officer or admin account to manage simulation playback, incidents, and alerts.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Username</label>
                <input
                  className="w-full rounded-lg border border-white/10 bg-[#090d10] px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/40"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
                <input
                  type="password"
                  className="w-full rounded-lg border border-white/10 bg-[#090d10] px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/40"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              {error ? <p className="text-xs text-red-400">{error}</p> : null}
              <Button type="submit" className="w-full bg-emerald-600 text-white hover:bg-emerald-500" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="mt-5 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => fastLogin('admin', 'admin123')}
                disabled={loading}
                className="flex-1 rounded-lg border border-white/10 bg-[#161e24] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
              >
                Login as Admin
              </button>
              <button
                type="button"
                onClick={() => fastLogin('officer', 'officer123')}
                disabled={loading}
                className="flex-1 rounded-lg border border-white/10 bg-[#161e24] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
              >
                Login as Officer
              </button>
            </div>
          </TiltCard>

          <div className="hidden lg:block h-full">
            <div className="relative h-full min-h-[400px] overflow-hidden rounded-3xl border border-white/10 bg-[#11171b] shadow-xl">
              <div className="absolute inset-0 z-0">
                <MapView segments={[]} incidents={[]} facilities={[]} />
              </div>
              <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-[2000] flex items-center justify-between rounded-2xl border border-white/10 bg-[#090d10]/80 p-3.5 backdrop-blur-md">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-emerald-400">Gandhinagar, GJ</div>
                  <div className="mt-0.5 text-xs font-semibold text-slate-200">Command Center Zone</div>
                </div>
                <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[10px] font-bold tracking-wider text-emerald-300">ONLINE</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Full-width Architecture Diagram */}
      <div className="mx-auto w-full max-w-7xl px-6">
        <div className="rounded-3xl border border-white/15">
          <ArchitectureDiagram />
        </div>
      </div>

      {/* Bottom Cards */}
      <div className="mx-auto w-full max-w-[1020px] px-6">
        <section className="grid gap-6 sm:grid-cols-2 mt-10 mb-8">
          <article className="group rounded-2xl border border-white/10 bg-[#11171b] p-6 transition-all hover:-translate-y-1 hover:border-emerald-500/30">
            <div className="mb-3 inline-flex rounded-xl bg-emerald-500/10 p-2.5 text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-100 tracking-tight">Incident Intelligence</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              AI narratives and action plans generated from live simulation context.
            </p>
          </article>

          <article className="group rounded-2xl border border-white/15 bg-[#11171b]/65 p-6 backdrop-blur-xl transition-all hover:-translate-y-1 hover:border-emerald-500/30">
            <div className="mb-3 inline-flex rounded-xl bg-emerald-500/10 p-2.5 text-emerald-400">
              <Siren className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-100 tracking-tight">Role-Based Access</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Admin controls user creation while officers focus on incidents and responses.
            </p>
          </article>
        </section>
      </div>
      </div>
    </div>
  )
}
