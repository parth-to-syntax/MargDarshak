import json
import re
import threading
from datetime import datetime

from groq import Groq
from dotenv import load_dotenv
import os
import pandas as pd
import redis

from router import find_diversion_routes, build_live_graph
from auth import save_incident, add_incident_log
import numpy as np

# --- RAG Setup (Standard Operating Procedures) ---
SOP_DOCUMENTS = [
    "CHEMICAL_SPILL: If a chemical spill occurs on a major highway (like GH Road), immediately close all lanes within a 1km radius and dispatch Hazmat.",
    "ACCIDENT: For severe accidents (severity 3), extend green lights on parallel arterial roads by 30 seconds to flush diverted traffic.",
    "CONGESTION: If traffic congestion exceeds 80% capacity on CH Road, activate VMS boards redirecting to KH Road.",
    "ROAD_CLOSED: When a road is fully closed, always prioritize diversion to 'trunk' or 'primary' roads, avoiding 'residential'.",
]

# Lazily load embedding model
_embedding_model = None
def get_embedding_model():
    global _embedding_model
    if _embedding_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            # all-MiniLM-L6-v2 produces a 384-dimensional vector
            _embedding_model = SentenceTransformer('all-MiniLM-L6-v2')
        except ImportError:
            pass
    return _embedding_model

def ingest_document_to_pinecone(text: str, metadata: dict | None = None, doc_id: str | None = None) -> bool:
    """
    Incrementally ingest any text document (SOP guideline, incident resolution case,
    traffic advisory, or operator notes) into Pinecone vector index with MiniLM embeddings.
    """
    pinecone_key = os.getenv("PINECONE_API_KEY")
    model = get_embedding_model()

    if not pinecone_key or model is None:
        if text not in SOP_DOCUMENTS:
            SOP_DOCUMENTS.append(text)
        print("[RAG] Pinecone not configured or model unavailable; appended to local in-memory knowledge store.")
        return False

    try:
        from pinecone import Pinecone
        pc = Pinecone(api_key=pinecone_key)
        index_name = os.getenv("PINECONE_INDEX_NAME", "margdarshak-sops")
        index = pc.Index(index_name)

        query_vector = model.encode(text).tolist()
        import uuid
        uid = doc_id or f"doc_{uuid.uuid4().hex[:10]}"
        meta = metadata.copy() if metadata else {}
        meta["text"] = text
        meta.setdefault("timestamp", datetime.now().isoformat())

        index.upsert(vectors=[{"id": uid, "values": query_vector, "metadata": meta}])
        print(f"[RAG] Incrementally ingested document into Pinecone: id={uid}")
        return True
    except Exception as e:
        print(f"[RAG] Failed incremental Pinecone ingestion: {e}")
        if text not in SOP_DOCUMENTS:
            SOP_DOCUMENTS.append(text)
        return False


def ingest_resolved_incident_to_pinecone(incident: dict, ai_output: dict | None = None) -> bool:
    """
    Incremental RAG Ingestion: Automatically indexes resolved incident cases and
    mitigation actions into Pinecone, allowing the Co-Pilot to learn from past incidents.
    """
    iid = incident.get("id", "UNKNOWN")
    loc = incident.get("location", "Unknown Location")
    itype = incident.get("type", "INCIDENT")
    sev = incident.get("severity", 1)
    actions = ", ".join(incident.get("operator_actions") or ["Standard operator triage"])

    mitigation = ""
    if ai_output:
        retiming = ai_output.get("signal_retiming", "")
        diversion = ai_output.get("diversion", "")
        if retiming:
            mitigation += f"Signal plan: {retiming}. "
        if diversion:
            mitigation += f"Diversion advice: {diversion}."

    case_text = (
        f"HISTORICAL_INCIDENT [{iid}]: {itype} at {loc} (Severity {sev}). "
        f"Mitigations: {mitigation or 'Traffic rerouted via parallel arterials'}. "
        f"Operator actions: {actions}. Incident successfully resolved."
    )

    metadata = {
        "doc_type": "resolved_incident",
        "incident_id": iid,
        "location": loc,
        "incident_type": itype,
        "severity": sev,
        "resolved_at": incident.get("resolved_at") or datetime.now().isoformat()
    }

    return ingest_document_to_pinecone(case_text, metadata=metadata, doc_id=f"incident_{iid}")


def retrieve_rag_context(query: str, top_k: int = 2) -> list[str]:
    """
    RAG Retrieval Step: Queries Pinecone Vector DB for both municipal SOPs and
    incremental historical incident cases using cosine similarity over MiniLM embeddings.
    Falls back to lexical keyword matching if Pinecone is offline.
    """
    pinecone_key = os.getenv("PINECONE_API_KEY")
    model = get_embedding_model()

    if pinecone_key and model is not None:
        try:
            from pinecone import Pinecone
            pc = Pinecone(api_key=pinecone_key)
            index_name = os.getenv("PINECONE_INDEX_NAME", "margdarshak-sops")
            index = pc.Index(index_name)

            query_vector = model.encode(query).tolist()
            result = index.query(
                vector=query_vector,
                top_k=top_k,
                include_metadata=True
            )

            matches = []
            for match in result.get('matches', []):
                if 'text' in match.metadata:
                    matches.append(match.metadata['text'])

            if matches:
                print(f"[RAG] Successfully retrieved {len(matches)} documents from Pinecone!")
                return matches

        except Exception as e:
            print(f"[RAG] Pinecone retrieval failed: {e}. Falling back to local store.")

    # --- Fallback: Lexical Keyword Match against in-memory SOP & Incident store ---
    query_lower = query.lower()
    scored = []
    for doc in SOP_DOCUMENTS:
        score = sum(1 for word in query_lower.split() if word in doc.lower())
        scored.append((score, doc))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [doc for score, doc in scored[:top_k] if score > 0] or SOP_DOCUMENTS[:top_k]

# Backward-compatible alias
retrieve_sops = retrieve_rag_context
# -------------------------------------------------

load_dotenv(override=True)
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")
_groq_key = (os.getenv("GROQ_API_KEY") or "").strip()

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
REDIS_AI_TTL = int(os.getenv("REDIS_AI_TTL", "86400"))
REDIS_ROUTE_TTL = int(os.getenv("REDIS_ROUTE_TTL", "86400"))

try:
    redis_pool = redis.ConnectionPool.from_url(REDIS_URL, decode_responses=True, socket_connect_timeout=2.0)
    redis_client = redis.Redis(connection_pool=redis_pool)
except Exception as e:
    print(f"[copilot] Failed to initialize Redis connection pool: {e}")
    redis_client = None



def _make_groq_client():
    if not _groq_key:
        return None
    try:
        return Groq(api_key=_groq_key)
    except Exception as exc:
        print(f"[copilot] Groq client disabled: {exc}")
        return None


client = _make_groq_client()

SYSTEM_PROMPT = """You are a traffic incident co-pilot for Gandhinagar, Gujarat, India.
You assist traffic control officers during live incidents in real time.

Your outputs must always be specific and actionable.
Always reference real Gandhinagar road names — GH Road, CH Road, Road 3,
KH Road, G Road, Ka Road, Gandhinagar Bypass Road, etc.
Never use generic advice like "monitor traffic" without naming a road and intersection.

For every incident update respond with EXACTLY this JSON and no other text:
{
  "signal_retiming": "...",
  "diversion_route": "...",
  "public_alert": "...",
  "narrative": "..."
}
CRITICAL: The values inside this JSON must be plain text paragraphs. Do NOT nest JSON arrays, dictionaries, or stringified JSON inside the string values.

signal_retiming rules:
- Name the exact intersection e.g. "GH Road x CH Road"
- Give exact phase changes in seconds e.g. "extend green from 40s to 75s"
- Justify with current queue length or speed drop

diversion_route rules:
- Give 2 candidate routes in activation sequence
- Each route: road names, estimated travel time, current load % of capacity
- State which to activate first and when to activate the backup

public_alert rules:
- Write exactly 3 versions separated by |
- VMS: max 90 chars, ALL CAPS
- RADIO: one natural sentence under 25 words
- SOCIAL: under 160 chars, end with #GandhinagarTraffic

narrative rules:
- Write as a verbal briefing to the officer
- Include: what happened, current state, what will happen in 10 min, what to watch
- Under 60 words
- No bullet points — flowing prose only"""


def build_incident_prompt(incident: dict,
                           routes: list,
                           frame_df: pd.DataFrame,
                           elapsed_min: int) -> list[dict]:

    WATCH_ROADS = [
        "GH Road", "CH Road", "Road 3", "KH Road",
        "G Road", "Ka Road", "Gandhinagar Bypass Road", "Road 2",
    ]

    road_lines = []
    for road in WATCH_ROADS:
        segs = frame_df[frame_df["street_name"] == road]
        if segs.empty:
            continue
        avg_spd = round(segs["speed"].mean())
        avg_ff  = round(segs["free_flow_speed"].mean())
        avg_vc  = round(segs["vehicle_count"].mean())
        drop    = round((1 - avg_spd / avg_ff) * 100) if avg_ff > 0 else 0
        status  = segs["incident_type"].iloc[0]
        road_lines.append(
            f"  {road:30s}: {avg_spd:3d} km/h  "
            f"(ff {avg_ff}, -{drop}% drop, ~{avg_vc} vehicles, {status})"
        )

    route_lines = []
    for i, r in enumerate(routes[:2], 1):
        mins = r["travel_time_s"] // 60
        secs = r["travel_time_s"] % 60
        load = round(r["max_vc_ratio"] * 100)
        route_lines.append(
            f"  Route {i}: {' → '.join(r['road_names'])} | "
            f"{mins}m {secs}s | max load {load}% capacity"
        )

    retrieved_sops = retrieve_sops(f"{incident['type']} {incident['location']}")
    sop_context = "\n".join(retrieved_sops)

    user_content = f"""LIVE INCIDENT REPORT — Gandhinagar Traffic Management
=====================================================
Incident type    : {incident['type']} (severity {incident.get('severity', 1)}/3)
Location         : {incident['location']}
Coordinates      : {incident['lat']}, {incident['lng']}
Current speed    : {incident['speed']} km/h
Elapsed time     : {elapsed_min} minutes since detection

LIVE NETWORK STATE (current frame readings):
{chr(10).join(road_lines) if road_lines else '  No live data available'}

COMPUTED DIVERSION CANDIDATES (BPR load-weighted A*):
{chr(10).join(route_lines) if route_lines else '  No viable routes computed'}

RELEVANT CITY SOP (RAG Context):
{sop_context}

Generate the four-part JSON response now.
Use only real Gandhinagar road names.
Be specific about intersections for signal retiming.
Adhere strictly to the SOP provided above."""

    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user",   "content": user_content},
    ]


def _parse_llm_response(raw: str) -> dict:
    fallback = {
        "signal_retiming": "Signal data unavailable — use manual protocols.",
        "diversion_route": "Diversion route unavailable — use manual protocols.",
        "public_alert":    "VMS: INCIDENT ON GH ROAD USE ALTERNATE ROUTES | "
                           "RADIO: Incident on GH Road, please use alternate routes. | "
                           "SOCIAL: Traffic incident on GH Road Gandhinagar. Use alternate routes. #GandhinagarTraffic",
        "narrative":       "Incident detected. Automated analysis unavailable. Manual assessment required.",
    }
    try:
        clean  = re.sub(r"```json|```", "", raw).strip()
        result = json.loads(clean)
        required = {"signal_retiming", "diversion_route", "public_alert", "narrative"}
        if required.issubset(result.keys()):
            return result
    except Exception:
        pass
    return fallback


def _llm_chat(
    messages: list[dict],
    *,
    temperature: float,
    max_tokens: int,
    json_output: bool = False,
) -> str:
    if client is None:
        raise RuntimeError("Missing GROQ_API_KEY in backend/.env")

    kwargs = {
        "model": GROQ_MODEL,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "messages": messages,
    }
    if "gpt-oss" in GROQ_MODEL:
        kwargs["reasoning_effort"] = "low"
    if json_output:
        kwargs["response_format"] = {"type": "json_object"}

    response = client.chat.completions.create(**kwargs)
    return response.choices[0].message.content or ""


class IncidentCoPilot:
    """
    Manages the 30-second autonomous reasoning loop and officer chat.
    One instance per running server. Call on_incident_detected() when
    event_detector fires. Call on_feed_tick() on every CSV frame.
    """

    def __init__(self, G_base):
        self.G_base           = G_base
        self.G_live           = G_base          # updated every tick
        self._latest_frame_df = None
        self._active_incident = None
        self._incident_start  = None
        # RAM fallback dictionaries when Redis is offline/unavailable
        self._ai_fallback:         dict = {}
        self._routes_fallback:     dict = {}
        self._debug_per_incident:  dict = {}    # id -> list of debug log strings (RAM only)
        self.narrative_log    = []              # list of {time, narrative, routes}
        self._chat_history    = []
        self._lock            = threading.RLock()
        self._timer           = None

    # Properties to maintain backwards compatibility with process-local RAM cache checks
    @property
    def _ai_per_incident(self) -> dict:
        return self._ai_fallback

    @property
    def _routes_per_incident(self) -> dict:
        return self._routes_fallback

    # ── Redis Helpers ──────────────────────────────────────────────
    def _redis_get(self, key: str) -> str | None:
        if redis_client is not None:
            try:
                val = redis_client.get(key)
                if val:
                    print(f"[Redis] Cache hit for key {key}")
                else:
                    print(f"[Redis] Cache miss for key {key}")
                return val
            except Exception as e:
                print(f"[Redis] Cache read FAILED for key {key}: {e}")
        return None

    def _redis_set(self, key: str, value: str, ttl: int) -> bool:
        if redis_client is not None:
            try:
                redis_client.setex(key, ttl, value)
                print(f"[Redis] Cache write SUCCESS for key {key}")
                return True
            except Exception as e:
                print(f"[Redis] Cache write FAILED for key {key}: {e}")
        return False

    def _redis_delete(self, key: str) -> bool:
        if redis_client is not None:
            try:
                redis_client.delete(key)
                print(f"[Redis] Cache delete SUCCESS for key {key}")
                return True
            except Exception as e:
                print(f"[Redis] Cache delete FAILED for key {key}: {e}")
        return False

    # ── Public interface ───────────────────────────────────────────

    def parse_voice_report(self, text: str, known_streets: list[str], channel: str = None) -> dict:
        """
        Uses LLM to extract street_name, incident_type, and severity from voice text based on the radio channel.
        """
        channel_guidance = ""
        if channel == "police":
            channel_guidance = "This is Police Dispatch. We handle accident reports and law enforcement events. Map to type: ACCIDENT or ROAD_CLOSED."
        elif channel == "fire":
            channel_guidance = "This is Fire & Rescue. We handle fires, hazards, and rescue situations. Map to type: ROAD_CLOSED or ACCIDENT."
        elif channel == "ems":
            channel_guidance = "This is Medical / EMS. We handle medical emergencies and ambulance routing. Map to type: ACCIDENT."
        elif channel == "traffic":
            channel_guidance = "This is Traffic Control. We handle congestion, blockages, and signals. Map to type: CONGESTION or ROAD_CLOSED."

        prompt = f"""
        You are a dispatch processor for Gandhinagar Traffic.
        {channel_guidance}
        Extract the street name, incident type, and severity from this radio transcript.
        
        For severity, listen closely to the transcript:
        - Output 3 if it mentions "high", "major", "severe", or "critical".
        - Output 2 if it mentions "medium", "moderate", or "average".
        - Output 1 if it mentions "low", "minor", or if no severity is mentioned.
        
        Transcript: "{text}"
        
        Known Streets (Use these!): {", ".join(known_streets[:50])}...
        
        Respond ONLY in JSON format:
        {{
            "street_name": "string or null",
            "type": "ACCIDENT or ROAD_CLOSED or CONGESTION or null",
            "severity": 1
        }}
        """
        try:
            raw = _llm_chat(
                [{"role": "user", "content": prompt}],
                temperature=0.1,
                max_tokens=100
            )
            match = re.search(r"\{.*\}", raw, re.DOTALL)
            if match:
                return json.loads(match.group(0))
        except Exception as e:
            print(f"[copilot] Voice parse failed: {e}")
        return {"street_name": None, "type": None}

    def on_feed_tick(self, frame_df: pd.DataFrame):
        """Call on every CSV frame tick; keep this non-blocking for playback."""
        with self._lock:
            self._latest_frame_df = frame_df

    def on_incident_detected(self, incident: dict, frame_df: pd.DataFrame):
        """
        Call when event_detector fires.
        incident dict must have: id, seg_id, location, type, severity,
                                 speed, time, lat, lng
        """
        threading.Thread(
            target=self._run_analysis,
            args=(incident, frame_df),
            daemon=True,
        ).start()

    def resolve_incident(self, incident_id: str, seg_id: str):
        with self._lock:
            self._redis_delete(f"margdarshak:routes:{incident_id}")
            self._redis_delete(f"margdarshak:ai:{incident_id}")
            self._routes_fallback.pop(incident_id, None)
            self._ai_fallback.pop(incident_id, None)
            self._debug_per_incident.pop(incident_id, None)

    def ingest_resolved_incident(self, incident: dict) -> bool:
        """Incrementally ingests a resolved incident into Pinecone vector index."""
        ai_output = self.get_last_ai(incident.get("id"))
        return ingest_resolved_incident_to_pinecone(incident, ai_output)

    def get_last_ai(self, incident_id: str | None = None) -> dict | None:
        """Return AI output for a specific incident, or the active one if no id given."""
        with self._lock:
            iid = incident_id
            if not iid:
                if self._active_incident:
                    iid = self._active_incident["id"]

            if iid:
                # Try reading from Redis first
                data = self._redis_get(f"margdarshak:ai:{iid}")
                if data is not None:
                    try:
                        return json.loads(data)
                    except Exception:
                        pass
                # Fallback to local RAM
                return self._ai_fallback.get(iid)

            if self._ai_fallback:
                return list(self._ai_fallback.values())[-1]
            return None

    def get_diversion_coords(self, incident_id: str | None = None) -> list:
        """Returns polyline coords for the best cached diversion route."""
        with self._lock:
            iid = incident_id
            if not iid:
                if self._active_incident:
                    iid = self._active_incident["id"]
                elif self._routes_fallback:
                    iid = list(self._routes_fallback.keys())[-1]

            if iid:
                # Try reading from Redis first
                data = self._redis_get(f"margdarshak:routes:{iid}")
                if data is not None:
                    try:
                        routes = json.loads(data)
                        return routes[0]["coords"] if routes else []
                    except Exception:
                        pass
                # Fallback to local RAM
                routes = self._routes_fallback.get(iid, [])
                return routes[0]["coords"] if routes else []
            return []

    def get_debug_log(self, incident_id: str | None = None) -> list[str]:
        """Returns the detailed routing/analysis process log for an incident."""
        with self._lock:
            iid = incident_id
            if not iid and self._debug_per_incident:
                iid = list(self._debug_per_incident.keys())[-1]
            return list(self._debug_per_incident.get(iid, [])) if iid else []

    def chat(self, officer_message: str) -> str:
        """Multi-turn officer Q&A with compact structured JSON context + local RAG."""
        with self._lock:
            incident = self._active_incident
            frame_df = self._latest_frame_df
            history = list(self._chat_history[-6:])

        # 1. Active incidents (compact)
        active_list = []
        try:
            from auth import load_incidents
            active_incs = [i for i in load_incidents() if i.get("status") == "ACTIVE"]
            for i in active_incs[:3]:
                active_list.append({
                    "id": i.get("id"),
                    "type": i.get("type"),
                    "road": i.get("location"),
                    "sev": i.get("severity"),
                    "speed_kmh": i.get("speed"),
                })
            if not incident and active_incs:
                incident = active_incs[0]
        except Exception:
            if incident:
                active_list.append({
                    "id": incident.get("id"),
                    "type": incident.get("type"),
                    "road": incident.get("location"),
                    "sev": incident.get("severity"),
                    "speed_kmh": incident.get("speed"),
                })

        # 2. Top 5 congested roads from latest frame (compact)
        congested = []
        if frame_df is not None and not frame_df.empty:
            try:
                grouped = (
                    frame_df.groupby("street_name", as_index=False)
                    .agg({"speed": "mean", "free_flow_speed": "mean", "vehicle_count": "sum"})
                    .sort_values("speed", ascending=True)
                    .head(5)
                )
                for _, r in grouped.iterrows():
                    congested.append({
                        "road": r["street_name"],
                        "speed": round(float(r["speed"])),
                        "ff": round(float(r["free_flow_speed"])),
                        "veh": int(r["vehicle_count"]),
                    })
            except Exception:
                pass

        # 3. Top 2 diversion routes for primary incident (compact)
        routes_ctx = []
        if incident and incident.get("id"):
            iid = incident["id"]
            raw_routes = self._routes_fallback.get(iid)
            if not raw_routes:
                cached = self._redis_get(f"margdarshak:routes:{iid}")
                if cached:
                    try:
                        raw_routes = json.loads(cached)
                    except Exception:
                        raw_routes = None
            if raw_routes:
                for idx, rt in enumerate(raw_routes[:2], 1):
                    roads = [n for n in rt.get("road_names", []) if n and n != "Unnamed"]
                    routes_ctx.append({
                        "alt": idx,
                        "roads": roads[:6],
                        "km": rt.get("length_km"),
                        "min": max(1, round(float(rt.get("travel_time_s", 0)) / 60)),
                    })

        # 4. Local RAG SOPs (no Pinecone required)
        sops = retrieve_rag_context(officer_message, top_k=2)

        compact_ctx = json.dumps({
            "active_incidents": active_list,
            "congested_roads": congested,
            "diversion_routes": routes_ctx,
            "sops": sops,
        }, separators=(",", ":"))

        messages = [
            {
                "role": "system",
                "content": (
                    "You are MargDarshak Co-Pilot for Gandhinagar Traffic Command Center. "
                    "Use ONLY the live JSON telemetry, diversion routes, and SOPs below. "
                    "Never say you lack real-time data. Never invent highways outside the JSON. "
                    "Be concise (2-4 sentences). If asked for a public alert, output VMS (<=90 chars CAPS), "
                    "RADIO (1 sentence), and SOCIAL (<=160 chars #GandhinagarTraffic).\n"
                    f"LIVE_CONTEXT_JSON={compact_ctx}"
                ),
            },
            *history,
            {"role": "user", "content": officer_message},
        ]

        try:
            reply = _llm_chat(messages, temperature=0.2, max_tokens=800).strip()
            if not reply:
                if active_list:
                    inc0 = active_list[0]
                    rt0 = f" Detour: {' -> '.join(routes_ctx[0]['roads'])}." if routes_ctx else ""
                    reply = f"Active {inc0['type']} on {inc0['road']} (Severity {inc0['sev']}).{rt0}"
                else:
                    reply = "No active incidents. All Gandhinagar corridors are clear."
            print(f"[copilot] Chatbot Raw Reply: {repr(reply)}")
        except Exception as e:
            reply = f"Co-pilot error: {str(e)}"

        with self._lock:
            self._chat_history.extend([
                {"role": "user", "content": officer_message},
                {"role": "assistant", "content": reply},
            ])
            self._chat_history = self._chat_history[-10:]

        return reply

    # ── Internal ───────────────────────────────────────────────────

    def _run_analysis(self, incident: dict, frame_df: pd.DataFrame):
        try:
            with self._lock:
                self._active_incident = incident
            incident_id = incident["id"]
            print(f"ROUTING STARTED: {incident_id}")
            add_incident_log(incident_id, f"Routing started for {incident_id}")
            
            start = datetime.fromisoformat(incident["created_at"]) if "created_at" in incident else datetime.now()
            elapsed = round((datetime.now() - start).total_seconds() / 60)

            try:
                from auth import load_incidents
                active_incidents = [i for i in load_incidents() if i.get("status") == "ACTIVE"]
                if not any(i["id"] == incident["id"] for i in active_incidents):
                    active_incidents.append(incident)
                G_live = build_live_graph(self.G_base, frame_df, active_incidents=active_incidents)
            except Exception as e:
                print(f"[copilot] build_live_graph failed: {e}")
                add_incident_log(incident_id, f"A* routing failed for {incident_id}")
                return

            try:
                dest_lat = float(incident["seg_end_lat"]) if incident.get("seg_end_lat") is not None else float(incident.get("lat") or 23.240)
                dest_lng = float(incident["seg_end_lng"]) if incident.get("seg_end_lng") is not None else float(incident.get("lng") or 72.660)
                
                # If destination is identical to origin, use a default city center destination for detour
                if abs(dest_lat - float(incident["lat"])) < 0.0001 and abs(dest_lng - float(incident["lng"])) < 0.0001:
                    dest_lat = 23.240
                    dest_lng = 72.660

                routes, route_debug = find_diversion_routes(
                    self.G_base,
                    float(incident["lat"]), float(incident["lng"]),
                    dest_lat, dest_lng,
                    incident=incident,
                    k=3,
                )
                print(f"ROUTING COMPLETED: {incident_id}")
            except Exception as e:
                print(f"ROUTING FAILED: {incident_id} - {e}")
                add_incident_log(incident_id, f"A* routing failed for {incident_id}")
                routes, route_debug = [], [f"[ROUTE] Fatal crash: {e}"]

            diversion_route = routes[0]["coords"] if routes else []
            
            # Update shared state and persist
            incident["diversion_route"] = diversion_route
            save_incident(incident)
            
            if diversion_route:
                add_incident_log(incident_id, f"Routing generated for {incident_id}")
            else:
                add_incident_log(incident_id, f"A* routing failed to find path for {incident_id}")

            # Save routing results to cache immediately so frontend maps can render routes
            routes_str = json.dumps(routes)
            self._redis_set(f"margdarshak:routes:{incident_id}", routes_str, REDIS_ROUTE_TTL)
            with self._lock:
                self._routes_fallback[incident_id] = routes
                ts = datetime.now().strftime("%H:%M:%S")
                self._debug_per_incident[incident_id] = (
                    [f"[RUN]    Analysis at {ts}"] +
                    route_debug
                )

            print(f"AI ANALYSIS STARTED: {incident_id}")
            messages = build_incident_prompt(incident, routes, frame_df, elapsed)
            try:
                llm_raw = _llm_chat(
                    messages,
                    temperature=0.15,
                    max_tokens=900,
                    json_output=True,
                )
                ai_output = _parse_llm_response(llm_raw)
            except Exception as e:
                print(f"[copilot] Groq call failed: {e}")
                # Fix: Provide the fallback dictionary directly instead of skipping
                ai_output = _parse_llm_response("")
            
            try:
                ai_output_str = json.dumps(ai_output)
                self._redis_set(f"margdarshak:ai:{incident_id}", ai_output_str, REDIS_AI_TTL)
                with self._lock:
                    self._ai_fallback[incident_id] = ai_output
                    ts = datetime.now().strftime("%H:%M:%S")
                    llm_debug = [
                        f"[LLM]    Model: {GROQ_MODEL} | temp=0.15 | max_tokens=900",
                        f"[LLM]    Incident: {incident['type']} on {incident['location']}",
                        f"[LLM]    signal_retiming: {ai_output.get('signal_retiming', '')[:80]}...",
                        f"[LLM]    diversion_route: {ai_output.get('diversion_route', '')[:80]}...",
                    ]
                    self._debug_per_incident[incident_id].extend(llm_debug)
            except Exception as e:
                print(f"[copilot] Failed to cache AI output: {e}")

        except Exception as e:
            print(f"[copilot] Unhandled error in _run_analysis: {e}")