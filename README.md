# 🚦 MargDarshak (मार्गदर्शक)

> **AI-Powered Urban Traffic Command Center, Spatial Detour Engine & Emergency Co-Pilot**

MargDarshak is a real-time traffic operations and incident response platform built for **Gandhinagar, Gujarat**. It unifies live road-network monitoring, hands-free voice radio dispatch, automated detour pathfinding, and AI-generated operational guidance across **Web** (React + Vite) and **Mobile** (React Native + Expo iOS/Android).

---

## 🎯 The Problem & Business Value

### What Issue Does It Solve?
In most city traffic command centers, incident response is fragmented and manual:
1. **Slow Triage (~4+ minutes):** Operators listen to chaotic police/field radio calls, manually locate the road on a map, and guess which parallel corridors are clear.
2. **Disconnected Alerts:** Drafting messages for Variable Message Signs (VMS), FM/police radio, and social media happens across separate tools, delaying public warnings.
3. **No Institutional Memory:** Past incident resolutions and city Standard Operating Procedures (SOPs) sit in static PDFs instead of guiding live decisions.

### How MargDarshak Solves It
* **Sub-second Voice-to-Map Triage:** Field officers hold Push-to-Talk on web or mobile; **Groq Whisper** transcribes the audio and extracts the street name and incident type to pin it on the map automatically.
* **Automated Spatial Detours:** **OSMnx + NetworkX** blocks the affected segment in-memory and computes the top 3 loopless alternate routes using **Yen's k-shortest paths**.
* **SOP-Grounded AI Co-Pilot:** **Groq (`llama-3.3-70b-versatile`) + Pinecone RAG** generates a structured response: detour activation plan, VMS/Radio/Social alerts, and a concise operator briefing.
* **Multi-Channel Broadcast:** One-click publishing to VMS boards, localized `en-IN` Text-to-Speech radio, and social feeds.

---

## ✨ Key Features

* **Interactive 1,053-Segment Map (HTML5 Canvas):** Hardware-accelerated Leaflet map (`preferCanvas: true`) displaying all 1,053 Gandhinagar road segments, live incident markers, and pink detour polylines.
* **Real-Time Incident Lifecycle:** Trigger, acknowledge, inspect, and resolve `ACCIDENT` and `ROAD_CLOSED` events with full audit logging.
* **Push-to-Talk Radio Dispatch:** Record audio directly in the browser or iOS/Android app; transcribed via `whisper-large-v3-turbo`.
* **AI Co-Pilot Chat:** Interactive operator chat grounded in live network state, active incidents, and Pinecone SOPs.
* **Cross-Platform Mobile App (`client_mobile/`):** Native iOS & Android app built with Expo SDK 58, featuring haptic feedback, native maps, and full parity with the web command center.

---

## 🏗️ Current System Architecture

```mermaid
graph TD
    subgraph Clients [Web & Mobile Clients]
        Web[React 18 + Vite + Leaflet Canvas]
        Mobile[React Native + Expo SDK 58 iOS/Android]
    end

    subgraph Backend [FastAPI Backend - Render]
        API[REST API & Bearer/Cookie Auth]
        Copilot[AI Co-Pilot & Incremental RAG]
        Router[OSMnx + NetworkX Detour Engine]
    end

    subgraph Data [Cloud Data & AI Services]
        Groq[Groq: llama-3.3-70b-versatile & whisper-large-v3-turbo]
        Pinecone[(Pinecone Vector DB - SOPs)]
        Redis[(Redis Cache + RAM Fallback)]
        Postgres[(Supabase PostgreSQL)]
        OSM[ahmedabad.graphml - Static OSM Network]
    end

    Web <-->|HTTPS / JSON| API
    Mobile <-->|HTTPS / Bearer JWT| API
    API --> Copilot
    Copilot <--> Groq
    Copilot <--> Pinecone
    Copilot <--> Redis
    Copilot --> Router
    Router --> OSM
    API <--> Postgres
```

---

## 💻 Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Web Frontend** | React 18, Vite, Tailwind CSS, Leaflet (`preferCanvas: true`), Lucide Icons, Recharts |
| **Mobile App** | React Native, Expo SDK 58, `react-native-maps`, `expo-audio`, `expo-speech`, `expo-haptics` |
| **Backend API** | Python 3.11, FastAPI, Uvicorn, Pandas, Pydantic |
| **Spatial Routing** | OSMnx, NetworkX (Yen's k-shortest paths + BPR impedance), Shapely |
| **AI & Speech** | Groq (`llama-3.3-70b-versatile` for reasoning, `whisper-large-v3-turbo` for STT) |
| **Vector RAG** | Pinecone (`all-MiniLM-L6-v2` 384-d embeddings) with lexical fallback |
| **Database & Cache** | Supabase PostgreSQL (`psycopg2-binary`), Redis distributed cache + in-memory fallback |
| **CI/CD & Hosting** | GitHub Actions, Vercel (Web), Render (API & Redis) |

---

## 📸 Screenshots

> **Tip:** Create a `docs/screenshots/` folder, save your captures there, and they will render automatically on GitHub:
>
> ```markdown
> ![Dashboard](docs/screenshots/dashboard.png)
> ![Radio Dispatch](docs/screenshots/radio.png)
> ![Mobile iOS App](docs/screenshots/mobile.png)
> ```

---

## 🚀 Getting Started

### 1. Backend Setup (`server/`)
```bash
cd server
python3 -m venv .venv
source .venv/bin/activate
pip install fastapi uvicorn pandas python-dotenv tweepy python-multipart groq osmnx networkx redis psycopg2-binary

# Configure server/.env (see server/.env.example)
uvicorn api:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Web Frontend (`client/`)
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. Mobile App (`client_mobile/`)
```bash
cd client_mobile
npm install --legacy-peer-deps
npx expo start -c
```
Scan the QR code with **Expo Go** on iOS/Android.
