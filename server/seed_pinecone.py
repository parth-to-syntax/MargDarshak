import os
from dotenv import load_dotenv
from pinecone import Pinecone
from sentence_transformers import SentenceTransformer

# Load API key from .env
load_dotenv()
api_key = os.getenv("PINECONE_API_KEY")

if not api_key:
    print("Error: PINECONE_API_KEY not found in .env")
    exit(1)

# 1. Connect to Pinecone
print("Connecting to Pinecone...")
pc = Pinecone(api_key=api_key)
index = pc.Index("margdarshak-sops")

# 2. Load the Embedding Model
print("Downloading/Loading Embedding Model (all-MiniLM-L6-v2)...")
model = SentenceTransformer('all-MiniLM-L6-v2')

# 3. Your City SOPs
sops = [
    "CHEMICAL_SPILL: If a chemical spill occurs on a major highway (like GH Road), immediately close all lanes within a 1km radius and dispatch Hazmat.",
    "ACCIDENT: For severe accidents (severity 3), extend green lights on parallel arterial roads by 30 seconds to flush diverted traffic.",
    "CONGESTION: If traffic congestion exceeds 80% capacity on CH Road, activate VMS boards redirecting to KH Road.",
    "ROAD_CLOSED: When a road is fully closed, always prioritize diversion to 'trunk' or 'primary' roads, avoiding 'residential'."
]

# 4. Convert text to vectors and upload
print("Uploading SOPs to Pinecone...")
vectors = []
for i, text in enumerate(sops):
    embedding = model.encode(text).tolist()
    # We store the actual text in the "metadata" so the Chatbot can read it later
    vectors.append({
        "id": f"sop_{i}", 
        "values": embedding, 
        "metadata": {"text": text}
    })

index.upsert(vectors=vectors)
print("✅ Done! Pinecone is seeded and ready for the interview.")
