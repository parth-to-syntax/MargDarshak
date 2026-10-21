import { useState, useRef, useCallback, useLayoutEffect, useEffect, forwardRef } from 'react'

/* ═══════════════════════════════════════════════════════════════
   Node definitions
   ═══════════════════════════════════════════════════════════════ */
const NODE_DATA = {
  frontend: {
    id: 'frontend', title: 'React Frontend', status: 'ACTIVE', statusColor: '#f97316',
    accentColor: '#f97316',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
      </svg>
    ),
    metrics: [
      { label: 'Map engine', value: 'Leaflet.js'       },
      { label: 'State',      value: 'React Hooks'      },
    ],
  },
  fastapi: {
    id: 'fastapi', title: 'FastAPI Backend', status: 'RUNNING', statusColor: '#10b981',
    accentColor: '#06b6d4',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6M9 12h6M9 15h4"/>
      </svg>
    ),
    metrics: [
      { label: 'Framework',  value: 'Python 3' },
      { label: 'Router',     value: 'NetworkX/Yen' },
    ],
  },
  redis: {
    id: 'redis', title: 'Redis Cache', status: 'ONLINE', statusColor: '#10b981',
    accentColor: '#f59e0b',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M12 12v9"/><path d="m8 17 4 4 4-4"/>
      </svg>
    ),
    metrics: [
      { label: 'Store',  value: 'Distributed TTL' },
      { label: 'Cache',  value: 'Routes & AI'     },
    ],
  },
  postgis: {
    id: 'postgis', title: 'PostGIS DB', status: 'OK', statusColor: '#10b981',
    accentColor: '#10b981',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>
      </svg>
    ),
    metrics: [
      { label: 'Index',   value: 'GiST R-Tree' },
      { label: 'Engine',  value: 'PostgreSQL'  },
    ],
  },
  ai: {
    id: 'ai', title: 'AI Copilot', status: 'RUNNING', statusColor: '#10b981',
    accentColor: '#8b5cf6',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a5 5 0 0 1 5 5c0 2-1 3.5-2.5 4.5L12 22l-2.5-10.5C8 10.5 7 9 7 7a5 5 0 0 1 5-5z"/>
      </svg>
    ),
    metrics: [
      { label: 'Model',    value: 'Llama 3 (Groq)' },
      { label: 'Tasks',    value: 'Narrative / VMS' },
    ],
  }
}

/* Edges between nodes */
const EDGE_DEFS = [
  { id: 'front-api',    from: 'frontend', to: 'fastapi',  label: 'Trigger Incident (HTTP)',   dir: 'v'  },
  { id: 'api-redis',    from: 'fastapi',  to: 'redis',    label: 'Shared Cache & Detours',    dir: 'hl' },
  { id: 'api-pg',       from: 'fastapi',  to: 'postgis',  label: 'Spatial Store / Read',      dir: 'hr' },
  { id: 'api-ai',       from: 'fastapi',  to: 'ai',       label: 'Detour Data → LLM Prompt',  dir: 'v'  },
]

/* ═══════════════════════════════════════════════════════════════
   Status badge
   ═══════════════════════════════════════════════════════════════ */
function StatusBadge({ status, color }) {
  return (
    <span className="pipe-badge" style={{ color, borderColor: color + '45', background: color + '0e' }}>
      <span className="pipe-badge-dot" style={{ background: color }} />
      {status}
    </span>
  )
}

/* ═══════════════════════════════════════════════════════════════
   Draggable node — forwards ref to its outer element
   ═══════════════════════════════════════════════════════════════ */
const DraggablePipeNode = forwardRef(function DraggablePipeNode({ node, small, onDrag }, ref) {
  const posRef   = useRef({ x: 0, y: 0 })
  const startRef = useRef(null)
  const [pos, setPos]         = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [hovered, setHovered]   = useState(false)

  const onMouseDown = useCallback((e) => {
    if (e.button !== 0) return
    e.preventDefault()
    setDragging(true)
    startRef.current = { mx: e.clientX, my: e.clientY, px: posRef.current.x, py: posRef.current.y }

    const move = (mv) => {
      const nx = startRef.current.px + mv.clientX - startRef.current.mx
      const ny = startRef.current.py + mv.clientY - startRef.current.my
      posRef.current = { x: nx, y: ny }
      setPos({ x: nx, y: ny })
      onDrag?.()
    }
    const up = () => {
      setDragging(false)
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }, [onDrag])

  const reset = useCallback(() => {
    posRef.current = { x: 0, y: 0 }
    setPos({ x: 0, y: 0 })
    // Let the DOM settle before re-measuring
    requestAnimationFrame(() => onDrag?.())
  }, [onDrag])

  const acc = node.accentColor

  return (
    <div
      ref={ref}
      onMouseDown={onMouseDown}
      onDoubleClick={reset}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title="Drag  ·  Double-click to reset"
      className={`pipe-node${small ? ' pipe-node--small' : ''}`}
      style={{
        transform: `translate(${pos.x}px, ${pos.y}px)`,
        cursor: dragging ? 'grabbing' : 'grab',
        zIndex: dragging ? 200 : hovered ? 10 : 2,
        userSelect: 'none',
        borderColor: dragging ? acc : hovered ? acc + '80' : 'rgba(0,0,0,0.09)',
        boxShadow: dragging
          ? `0 22px 44px rgba(0,0,0,0.13), 0 0 0 2px ${acc}`
          : hovered
          ? `0 6px 24px rgba(0,0,0,0.09), 0 0 0 1.5px ${acc}55`
          : '0 2px 10px rgba(0,0,0,0.06)',
        transition: dragging
          ? 'box-shadow 0.15s, border-color 0.15s'
          : 'transform 0.3s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.2s, border-color 0.2s',
      }}
    >
      <div className="pipe-node-bar" style={{ background: acc }} />
      <div className="pipe-node-head">
        <span className="pipe-node-icon" style={{ color: acc, background: acc + '14' }}>
          {node.icon}
        </span>
        <span className="pipe-node-title">{node.title}</span>
        <StatusBadge status={node.status} color={node.statusColor} />
      </div>
      <div className="pipe-node-metrics">
        {node.metrics.map((m) => (
          <div key={m.label} className="pipe-metric-row">
            <span className="pipe-metric-label">{m.label}</span>
            <span className="pipe-metric-value">{m.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
})

/* ═══════════════════════════════════════════════════════════════
   SVG edge line + label + arrow — fully dynamic
   ═══════════════════════════════════════════════════════════════ */
function EdgeLine({ edge }) {
  const { x1, y1, x2, y2, dir, label } = edge
  const labelRef = useRef(null)
  const [labelW, setLabelW] = useState(90)

  useEffect(() => {
    if (labelRef.current) {
      try {
        const bb = labelRef.current.getBBox()
        setLabelW(bb.width + 20)
      } catch (_) {}
    }
  }, [label])

  let d
  const midX = (x1 + x2) / 2
  const midY = (y1 + y2) / 2

  if (dir === 'v') {
    const dy = y2 - y1
    // Cubic bezier that curves toward centre
    d = `M ${x1} ${y1} C ${x1} ${y1 + dy * 0.45} ${x2} ${y2 - dy * 0.45} ${x2} ${y2}`
  } else {
    // Horizontal straight line
    d = `M ${x1} ${y1} L ${x2} ${y2}`
  }

  const lh = 16
  const lw = labelW

  return (
    <g>
      {/* Ghost track */}
      <path d={d} stroke="#e7e5e4" strokeWidth="2" fill="none" />
      {/* Animated dashed flow */}
      <path
        d={d}
        stroke="#a8a29e"
        strokeWidth="1.5"
        fill="none"
        strokeDasharray="5 4"
        markerEnd="url(#pipe-arrow)"
        className="pipe-edge-anim"
      />
      {/* Label pill */}
      <rect
        x={midX - lw / 2} y={midY - lh / 2}
        width={lw} height={lh}
        rx={lh / 2}
        fill="#faf7f2"
        stroke="#e7e5e4"
        strokeWidth="1"
      />
      <text
        ref={labelRef}
        x={midX} y={midY}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="8.5"
        fill="#a8a29e"
        fontWeight="600"
        fontFamily="Inter, sans-serif"
        style={{ pointerEvents: 'none', letterSpacing: '0.03em' }}
      >
        {label}
      </text>
    </g>
  )
}

/* ═══════════════════════════════════════════════════════════════
   Main export
   ═══════════════════════════════════════════════════════════════ */
export default function ArchitectureDiagram() {
  const containerRef = useRef(null)
  const nodeRefs     = useRef({})
  const [edges, setEdges] = useState([])
  const [tick, setTick]   = useState(0)

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 2000)
    return () => clearInterval(id)
  }, [])

  /* Measure all node rects relative to the canvas container */
  const recompute = useCallback(() => {
    requestAnimationFrame(() => {
      const canvas = containerRef.current
      if (!canvas) return
      const cR = canvas.getBoundingClientRect()

      const rct = (id) => {
        const el = nodeRefs.current[id]
        if (!el) return null
        const r = el.getBoundingClientRect()
        return {
          top:    r.top    - cR.top,
          bottom: r.bottom - cR.top,
          left:   r.left   - cR.left,
          right:  r.right  - cR.left,
          cx:     r.left   - cR.left + r.width  / 2,
          cy:     r.top    - cR.top  + r.height / 2,
        }
      }

      const computed = EDGE_DEFS.map((def) => {
        const f = rct(def.from)
        const t = rct(def.to)
        if (!f || !t) return null
        let x1, y1, x2, y2
        if (def.dir === 'v') {
          x1 = f.cx;    y1 = f.bottom
          x2 = t.cx;    y2 = t.top
        } else if (def.dir === 'hl') {          // fastapi left → mongo right
          x1 = f.left;  y1 = f.cy
          x2 = t.right; y2 = t.cy
        } else {                                  // fastapi right → redis left
          x1 = f.right; y1 = f.cy
          x2 = t.left;  y2 = t.cy
        }
        return { ...def, x1, y1, x2, y2 }
      }).filter(Boolean)

      setEdges(computed)
    })
  }, [])

  useLayoutEffect(() => {
    recompute()
    window.addEventListener('resize', recompute)
    return () => window.removeEventListener('resize', recompute)
  }, [recompute])

  /* Stable ref-registrar: memoised per id */
  const makeRef = useCallback((id) => (el) => {
    nodeRefs.current[id] = el
    if (el) recompute()
  }, [recompute])

  const uptime = ['00:12:44', '00:12:46', '00:12:48', '00:12:50'][tick % 4]

  return (
    <section className="pipe-section">

      {/* ── Header ── */}
      <div className="pipe-header">
        <div className="pipe-badge-wrap">
          <span className="pipe-live-dot" />
          <span>System Pipeline</span>
        </div>
        <h2 className="pipe-title">How MargDarshak Works</h2>
        <p className="pipe-desc">
          Event-driven pipeline: simulation → intelligence → UI.
          <span className="pipe-hint">Drag nodes · double-click to reset</span>
        </p>
      </div>

      {/* ── Canvas ── */}
      <div ref={containerRef} className="pipe-canvas">

        {/* SVG overlay — redrawn on every drag tick */}
        <svg className="pipe-svg" aria-hidden="true">
          <defs>
            <marker
              id="pipe-arrow" viewBox="0 0 10 10"
              refX="9" refY="5"
              markerWidth="5" markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 9 5 L 0 9 Z" fill="#a8a29e" />
            </marker>
          </defs>
          {edges.map((edge) => (
            <EdgeLine key={edge.id} edge={edge} />
          ))}
        </svg>

        {/* Uptime pill */}
        <div className="pipe-uptime-bar">
          <span className="pipe-uptime-dot" />
          <span className="pipe-uptime-text">All systems operational</span>
          <span className="pipe-uptime-ts">{uptime}</span>
        </div>

        {/* Frontend */}
        <DraggablePipeNode ref={makeRef('frontend')} node={NODE_DATA.frontend} onDrag={recompute} />

        {/* FastAPI + branches */}
        <div className="pipe-branch-row">
          <DraggablePipeNode ref={makeRef('redis')}   node={NODE_DATA.redis}   onDrag={recompute} small />
          <DraggablePipeNode ref={makeRef('fastapi')} node={NODE_DATA.fastapi} onDrag={recompute} />
          <DraggablePipeNode ref={makeRef('postgis')} node={NODE_DATA.postgis} onDrag={recompute} small />
        </div>

        {/* AI */}
        <DraggablePipeNode ref={makeRef('ai')}       node={NODE_DATA.ai}      onDrag={recompute} />
      </div>

      {/* ── Legend ── */}
      <div className="pipe-legend">
        {[
          { color: '#f59e0b', label: 'Distributed Cache' },
          { color: '#06b6d4', label: 'FastAPI Backend' },
          { color: '#f97316', label: 'React Frontend' },
          { color: '#8b5cf6', label: 'AI Co-Pilot / RAG' },
          { color: '#10b981', label: 'Operational' },
          { color: '#10b981', label: 'Spatial DB' },
        ].map((item) => (
          <div key={item.label} className="pipe-legend-item">
            <span className="pipe-legend-dot" style={{ background: item.color }} />
            <span className="pipe-legend-text">{item.label}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
