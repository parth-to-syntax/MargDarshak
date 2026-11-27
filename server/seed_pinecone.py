import argparse
import os
import sys
import uuid
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()
api_key = os.getenv("PINECONE_API_KEY")
index_name = os.getenv("PINECONE_INDEX_NAME", "margdarshak-sops")

if not api_key:
    print("Error: PINECONE_API_KEY not found in .env")
    exit(1)

from pinecone import Pinecone
from sentence_transformers import SentenceTransformer

print(f"Connecting to Pinecone index: '{index_name}'...")
pc = Pinecone(api_key=api_key)
index = pc.Index(index_name)

print("Loading Embedding Model (all-MiniLM-L6-v2, 384 dimensions)...")
model = SentenceTransformer('all-MiniLM-L6-v2')


def seed_base_knowledge():
    """Seeds initial municipal SOPs and benchmark incident case histories."""
    documents = [
        # Municipal SOP Guidelines
        {
            "id": "sop_001",
            "text": "CHEMICAL_SPILL: If a chemical spill occurs on a major highway (like GH Road), immediately close all lanes within a 1km radius and dispatch Hazmat.",
            "metadata": {"doc_type": "sop", "category": "HAZMAT"}
        },
        {
            "id": "sop_002",
            "text": "ACCIDENT: For severe accidents (severity 3), extend green lights on parallel arterial roads by 30 seconds to flush diverted traffic.",
            "metadata": {"doc_type": "sop", "category": "TRAFFIC_SIGNAL"}
        },
        {
            "id": "sop_003",
            "text": "CONGESTION: If traffic congestion exceeds 80% capacity on CH Road, activate VMS boards redirecting to KH Road.",
            "metadata": {"doc_type": "sop", "category": "VMS_ALERT"}
        },
        {
            "id": "sop_004",
            "text": "ROAD_CLOSED: When a road is fully closed, always prioritize diversion to 'trunk' or 'primary' roads, avoiding 'residential'.",
            "metadata": {"doc_type": "sop", "category": "ROUTING"}
        },
        # Historical Incident Case Studies (Incremental RAG Foundation)
        {
            "id": "hist_inc_001",
            "text": "HISTORICAL_CASE [GH_ROAD_COLLISION]: Multi-vehicle accident near Sector 16. CH Road signal green time extended by 35s. Diverted 60% of volume through Road 3. Normal clearance achieved in 22 minutes.",
            "metadata": {"doc_type": "resolved_incident", "location": "GH Road", "severity": 3}
        },
        {
            "id": "hist_inc_002",
            "text": "HISTORICAL_CASE [CHH_ROAD_WATERLOGGING]: Road closed due to monsoon flash flood. Diversion routed through G Road and KH Road. VMS boards deployed at Sector 7 junction.",
            "metadata": {"doc_type": "resolved_incident", "location": "CHH Road", "severity": 2}
        }
    ]

    print(f"Uploading {len(documents)} base documents to Pinecone...")
    vectors = []
    for doc in documents:
        meta = doc["metadata"]
        meta["text"] = doc["text"]
        meta["timestamp"] = datetime.now().isoformat()
        embedding = model.encode(doc["text"]).tolist()
        vectors.append({
            "id": doc["id"],
            "values": embedding,
            "metadata": meta
        })

    index.upsert(vectors=vectors)
    print("✅ Initial SOPs and historical incident cases successfully seeded into Pinecone!")


def ingest_single_document(text: str, doc_id: str | None = None, doc_type: str = "custom_sop"):
    """Incrementally ingests a single new document or resolved case into Pinecone."""
    uid = doc_id or f"inc_{uuid.uuid4().hex[:8]}"
    print(f"Incrementally vectorizing and upserting document [{uid}]...")
    embedding = model.encode(text).tolist()
    metadata = {
        "text": text,
        "doc_type": doc_type,
        "timestamp": datetime.now().isoformat()
    }
    index.upsert(vectors=[{"id": uid, "values": embedding, "metadata": metadata}])
    print(f"✅ Incremental ingestion complete: Document [{uid}] added to Pinecone.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Pinecone RAG Seed & Incremental Ingestion CLI")
    parser.add_argument("--ingest", type=str, help="Text of document or incident case to incrementally ingest")
    parser.add_argument("--id", type=str, default=None, help="Optional document ID for incremental ingestion")
    parser.add_argument("--type", type=str, default="custom_sop", help="Document type (sop, resolved_incident, advisory)")

    args = parser.parse_args()
    if args.ingest:
        ingest_single_document(args.ingest, doc_id=args.id, doc_type=args.type)
    else:
        seed_base_knowledge()
