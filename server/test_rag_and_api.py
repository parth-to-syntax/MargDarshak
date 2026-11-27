import os
import unittest
from fastapi.testclient import TestClient
from api import app
from copilot import (
    ingest_document_to_pinecone,
    ingest_resolved_incident_to_pinecone,
    retrieve_rag_context,
    SOP_DOCUMENTS,
)

client = TestClient(app)


class TestMargDarshakRAGAndAPI(unittest.TestCase):

    def test_health_check(self):
        """Verify backend health endpoint is active and returning 200 OK."""
        response = client.get("/health")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data.get("status"), "ok")

    def test_rag_retrieval_fallback(self):
        """Verify RAG retrieval returns relevant matches from in-memory fallback knowledge."""
        query = "chemical spill"
        results = retrieve_rag_context(query, top_k=1)
        self.assertGreater(len(results), 0)
        self.assertIn("CHEMICAL_SPILL", results[0])

    def test_rag_incremental_ingestion_fallback(self):
        """Verify incremental document ingestion updates knowledge store when offline."""
        custom_rule = "FESTIVAL_DIVERSION: During Navratri, close Sector 11 main plaza and route via KH Road."
        doc_id = "test_rule_navratri"

        # Ingest document
        ingest_document_to_pinecone(custom_rule, metadata={"category": "festival"}, doc_id=doc_id)

        # Verify retrieval discovers newly ingested knowledge
        results = retrieve_rag_context("Navratri festival sector 11", top_k=2)
        self.assertTrue(any("Navratri" in res for res in results))

    def test_rag_incremental_incident_resolution_ingestion(self):
        """Verify resolved incidents are transformed into historical cases and indexed for RAG."""
        mock_incident = {
            "id": "INC_TEST_99",
            "type": "ACCIDENT",
            "location": "GH Road near Sector 16",
            "severity": 3,
            "speed": 5,
            "operator_actions": ["Extended CH Road green phase", "VMS board updated"],
            "resolved_at": "2026-10-25T15:00:00"
        }
        mock_ai = {
            "signal_retiming": "Add 30s to parallel arterials",
            "diversion": "Divert via CH Road"
        }

        ingest_resolved_incident_to_pinecone(mock_incident, mock_ai)

        # Query RAG for this corridor
        results = retrieve_rag_context("GH Road accident Sector 16", top_k=2)
        self.assertTrue(any("INC_TEST_99" in res or "GH Road" in res for res in results))

    def test_rag_api_endpoints(self):
        """Verify /rag/ingest and /rag/query HTTP endpoints."""
        # Test POST /rag/ingest
        ingest_payload = {
            "text": "METRO_CONSTRUCTION: Road 3 narrowed to 1 lane between 22:00 and 06:00.",
            "metadata": {"type": "construction"},
            "doc_id": "metro_work_01"
        }
        post_res = client.post("/rag/ingest", json=ingest_payload)
        self.assertEqual(post_res.status_code, 200)
        self.assertTrue(post_res.json().get("ok"))

        # Test GET /rag/query
        get_res = client.get("/rag/query?q=metro+construction+road+3")
        self.assertEqual(get_res.status_code, 200)
        data = get_res.json()
        self.assertGreater(data.get("count", 0), 0)


if __name__ == "__main__":
    unittest.main()
