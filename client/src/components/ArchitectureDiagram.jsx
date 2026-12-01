export default function ArchitectureDiagram() {
  return (
    <div
      className="relative w-full overflow-hidden rounded-3xl border border-white/15 bg-[#090d10]/90 p-6 shadow-2xl backdrop-blur-xl"
      style={{
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Live System Architecture
          </span>
          <h2 className="mt-1.5 text-lg font-bold tracking-tight text-slate-100">
            MargDarshak Event &amp; Routing Pipeline
          </h2>
        </div>
        <span className="font-mono text-[11px] text-slate-400">
          Clients &rarr; FastAPI &rarr; OSMnx / Groq / Data
        </span>
      </div>

      {/* 3-Tier Architecture Grid */}
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        {/* TIER 1: Clients (Browser + Mobile Device shapes) */}
        <div className="flex flex-col gap-4 lg:col-span-3">
          {/* Browser Window Node */}
          <div className="rounded-xl border border-emerald-500/30 bg-white/[0.04] backdrop-blur-md transition-transform hover:-translate-y-0.5">
            <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-red-400/70" />
              <span className="h-2 w-2 rounded-full bg-amber-400/70" />
              <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
              <span className="ml-auto font-mono text-[9px] text-slate-400">WEB SPA</span>
            </div>
            <div className="p-3">
              <div className="text-xs font-bold text-slate-100">React 18 + Vite</div>
              <div className="mt-0.5 text-[11px] text-slate-400">Leaflet Canvas (1,053 segs)</div>
            </div>
          </div>

          {/* Mobile Device Node */}
          <div className="rounded-2xl border border-cyan-500/30 bg-white/[0.04] p-3 backdrop-blur-md transition-transform hover:-translate-y-0.5">
            <div className="mb-1.5 flex items-center justify-between">
              <div className="mx-auto h-1 w-8 rounded-full bg-slate-600" />
            </div>
            <div className="text-xs font-bold text-slate-100">React Native (Expo)</div>
            <div className="mt-0.5 text-[11px] text-slate-400">iOS Haptics · PTT · Maps</div>
          </div>
        </div>

        {/* TIER 2: Core Backend & Compute Engines (Sharp Service Nodes) */}
        <div className="flex flex-col gap-3 lg:col-span-5">
          {/* FastAPI Gateway */}
          <div className="flex items-center justify-between rounded-lg border-l-4 border-l-emerald-400 border border-white/10 bg-[#11171b] px-4 py-3">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">API Gateway</div>
              <div className="text-xs font-bold text-slate-100">FastAPI + Uvicorn</div>
              <div className="text-[11px] text-slate-400">Bearer/Cookie Auth · Async Persistence</div>
            </div>
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">:8000</span>
          </div>

          {/* Spatial Routing Engine */}
          <div className="flex items-center justify-between rounded-lg border-l-4 border-l-fuchsia-400 border border-white/10 bg-[#11171b] px-4 py-3">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-fuchsia-400">Routing Engine</div>
              <div className="text-xs font-bold text-slate-100">OSMnx + NetworkX</div>
              <div className="text-[11px] text-slate-400">Yen&apos;s k-Shortest Paths · BPR Weights</div>
            </div>
            <span className="rounded bg-fuchsia-500/15 px-2 py-0.5 font-mono text-[10px] text-fuchsia-300">k=3</span>
          </div>

          {/* Groq AI & Speech */}
          <div className="flex items-center justify-between rounded-lg border-l-4 border-l-amber-400 border border-white/10 bg-[#11171b] px-4 py-3">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">AI &amp; Speech</div>
              <div className="text-xs font-bold text-slate-100">Groq Cloud</div>
              <div className="text-[11px] text-slate-400">gpt-oss-20b Co-Pilot · Whisper v3 Turbo</div>
            </div>
            <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">LLM/STT</span>
          </div>
        </div>

        {/* TIER 3: Data & Storage (Circular / Cylindrical Database Nodes) */}
        <div className="flex flex-col items-center gap-3.5 lg:col-span-4">
          {/* Supabase Postgres */}
          <div className="flex w-full items-center gap-3 rounded-full border border-sky-500/30 bg-sky-500/[0.06] px-4 py-2.5 backdrop-blur-md">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sky-400/50 bg-sky-500/20 font-mono text-[10px] font-bold text-sky-300">
              PG
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-100">Supabase PostgreSQL</div>
              <div className="truncate text-[10px] text-slate-400">Incidents · Logs · RBAC</div>
            </div>
          </div>

          {/* Redis Cache */}
          <div className="flex w-full items-center gap-3 rounded-full border border-rose-500/30 bg-rose-500/[0.06] px-4 py-2.5 backdrop-blur-md">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rose-400/50 bg-rose-500/20 font-mono text-[10px] font-bold text-rose-300">
              RD
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-100">Redis Distributed Cache</div>
              <div className="truncate text-[10px] text-slate-400">Routes · AI · RAM Fallback</div>
            </div>
          </div>

          {/* Pinecone Vector DB */}
          <div className="flex w-full items-center gap-3 rounded-full border border-emerald-500/30 bg-emerald-500/[0.06] px-4 py-2.5 backdrop-blur-md">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/20 font-mono text-[10px] font-bold text-emerald-300">
              VEC
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-100">Pinecone + Local RAG</div>
              <div className="truncate text-[10px] text-slate-400">384-d MiniLM · City SOPs</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
