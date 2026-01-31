import requests

BASE_URL = "http://localhost:5000"
TIMEOUT = 30

def test_get_document_details():
    # Define valid document payload according to instructions
    payload = {
        "originalFilename": "test_doc.txt",
        "storagePath": "/storage/test_doc.txt",
        "fileSize": 1024,
        "contentType": "text/plain"
    }

    created_doc_id = None

    try:
        # Create a new document to obtain a valid document ID
        create_resp = requests.post(
            f"{BASE_URL}/api/documents",
            json=payload,
            timeout=TIMEOUT
        )
        assert create_resp.status_code == 201, f"Expected status 201 on document creation, got {create_resp.status_code}"
        created_doc = create_resp.json()
        # Attempt to get the document ID from the response
        assert "id" in created_doc, "Response JSON missing 'id' field"
        created_doc_id = created_doc["id"]

        # Test GET /api/documents/{id} with valid ID
        get_resp = requests.get(
            f"{BASE_URL}/api/documents/{created_doc_id}",
            timeout=TIMEOUT
        )
        assert get_resp.status_code == 200, f"Expected status 200 for valid document ID, got {get_resp.status_code}"
        doc_details = get_resp.json()
        # Validate returned details match creation payload
        assert isinstance(doc_details, dict), "Document details response not a JSON object"
        # Check key fields in detail response
        for key in ["originalFilename", "storagePath", "fileSize", "contentType"]:
            assert key in doc_details, f"Document details missing expected key '{key}'"
        # Optionally verify fields match original input
        assert doc_details["originalFilename"] == payload["originalFilename"]
        assert doc_details["storagePath"] == payload["storagePath"]
        assert doc_details["fileSize"] == payload["fileSize"]
        assert doc_details["contentType"] == payload["contentType"]

        # Test GET /api/documents/{id} with an invalid/non-existent ID
        invalid_id = 999999999  # Large number to minimize chance of existing
        if created_doc_id == invalid_id:
            invalid_id += 1
        invalid_resp = requests.get(
            f"{BASE_URL}/api/documents/{invalid_id}",
            timeout=TIMEOUT
        )
        assert invalid_resp.status_code == 404, f"Expected status 404 for invalid document ID, got {invalid_resp.status_code}"

    finally:
        # Cleanup: delete the created document if possible
        if created_doc_id is not None:
            try:
                requests.delete(f"{BASE_URL}/api/documents/{created_doc_id}", timeout=TIMEOUT)
            except Exception:
                pass

test_get_document_details()