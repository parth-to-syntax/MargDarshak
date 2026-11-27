# 🚦 MargDarshak

> **An AI-powered Traffic Operations & Incident Co-Pilot for Gandhinagar**

MargDarshak is a next-generation urban traffic command center platform. It intelligently simulates live traffic feeds, automatically detects incidents, and provides operators with real-time, LLM-generated guidance (including signal retiming, diversion routes, and public alerts).

## ✨ Key Features
- **Real-Time Incident Triage**: Tracks `ACCIDENT` and `ROAD_CLOSED` events in a shared state with instant operator response.
- **Incremental RAG & AI Co-Pilot**: Utilizes Groq LLM grounded in Pinecone vector search with incremental ingestion of both municipal SOPs and resolved incident histories.
- **Dynamic Spatial Routing**: Computes detour candidates on an OSMnx + NetworkX road graph using BPR impedance weighting and Yen's k-shortest paths.
- **Voice-Triggered Reporting**: Enables hands-free incident creation via Groq Whisper audio transcription.
- **Multi-Channel Publishing**: Seamlessly pushes alerts to VMS, radio TTS, and social feeds.
- **Automated CI/CD**: Full GitHub Actions test, build, and validation pipeline.

---

## 🏗️ System Architecture

Below is the high-level architecture of MargDarshak, illustrating the flow between the Vite/React frontend, the FastAPI backend, Pinecone vector RAG, and AI routing services.

```mermaid
graph TD
    %% Frontend Components
    subgraph Frontend [Client - React + Vite]
        UI_Dashboard[Dashboard UI]
        UI_Radio[Voice / Radio UI]
        UI_Alerts[Alerts & Publishing UI]
    end

    %% Backend Components
    subgraph Backend [Server - FastAPI]
        API_Endpoints[API Router & Auth]
        State[Incident State & Triage Manager]
        Copilot[AI Co-Pilot & Incremental RAG]
        Router[OSMnx Spatial Routing Engine]
    end

    %% Persistence & External Services
    subgraph External [External Services & Vector DB]
        LLM[Groq Llama-3.1 & Whisper]
        PineconeDB[(Pinecone Vector DB - RAG)]
        RedisCache[(Redis Distributed Cache)]
        PostgresDB[(PostgreSQL 15 / PostGIS)]
        OSM[OpenStreetMap Data]
    end

    %% Flow
    UI_Dashboard <-->|Polled Updates| API_Endpoints
    UI_Radio -->|Voice Audio| API_Endpoints
    UI_Alerts -->|Publish Commands| API_Endpoints

    API_Endpoints <--> State
    State --> Copilot
    Copilot <--> LLM
    Copilot <--> PineconeDB
    Copilot <--> RedisCache
    Copilot <--> Router
    Router <--> OSM
    API_Endpoints <--> PostgresDB
```

---

## 💻 Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons, Leaflet
- **Backend**: Python 3.11, FastAPI, Uvicorn, Pandas, NetworkX, OSMnx
- **Vector DB & RAG**: Pinecone (MiniLM-L6-v2 embeddings) with incremental document and incident ingestion
- **Database & Cache**: PostgreSQL 15 (PostGIS), Redis distributed cache
- **AI & Audio**: Groq (Llama-3.1, Whisper-large-v3-turbo)
- **DevOps & CI/CD**: Docker Compose, GitHub Actions (Backend Tests, Frontend Build, Container Lint), Vercel & Render

---

## 🚀 Getting Started

### 1. Backend Setup

The backend handles the simulation loop, routing, and AI generation.

```bash
cd server
python3 -m venv .venv
source .venv/bin/activate
pip install fastapi uvicorn pandas python-dotenv tweepy python-multipart groq osmnx networkx redis

# Set up your environment variables
echo "GROQ_API_KEY=your_key_here" > .env

# Run the backend
uvicorn api:app --host 0.0.0.0 --port 8000 --reload
```
*(Make sure to run the server from the `server` directory so the CSV and graph cache resolve correctly).*

### 2. Frontend Setup

The frontend is a modern React SPA.

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` to view the dashboard!

---

## ☁️ Deployment Note (Vercel)

The `client` directory is fully optimized for Vercel deployment. You can connect your GitHub repository to Vercel, set the **Root Directory** to `client/`, and Vercel will automatically detect the Vite framework and handle the build (`npm run build`). Just be sure to set your production backend URL (e.g., `VITE_API_URL`) in your Vercel project environment variables!