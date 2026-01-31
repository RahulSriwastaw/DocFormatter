import requests

BASE_URL = "http://localhost:5000"
TIMEOUT = 30
HEADERS = {"Content-Type": "application/json"}


def test_start_document_analysis():
    # Payload for document creation per instructions
    document_payload = {
        "originalFilename": "test_document.docx",
        "storagePath": "documents/test_document.docx",
        "fileSize": 1024,
        "contentType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }

    document_id = None
    try:
        # Create a new document to get valid document ID
        create_response = requests.post(
            f"{BASE_URL}/api/documents",
            json=document_payload,
            headers=HEADERS,
            timeout=TIMEOUT,
        )
        assert create_response.status_code == 201, f"Document creation failed: {create_response.text}"
        create_data = create_response.json()
        document_id = create_data.get("id")
        assert isinstance(document_id, int), "Document ID not returned or invalid"

        # Start document analysis for the created document
        analyze_response = requests.post(
            f"{BASE_URL}/api/documents/{document_id}/analyze",
            timeout=TIMEOUT,
        )
        assert analyze_response.status_code == 200, f"Analysis initiation failed: {analyze_response.text}"
        analyze_data = analyze_response.json()
        # We expect at least a confirmation message in response body
        assert isinstance(analyze_data, dict), "Response is not a JSON object"
        # Check for confirmation message keys or text (flexible, as PRD does not specify exact response schema)
        assert any(
            key in analyze_data for key in ["message", "status", "confirmation"]
        ), "No confirmation message found in response"

    finally:
        # Cleanup: delete the created document if created
        if document_id is not None:
            try:
                requests.delete(
                    f"{BASE_URL}/api/documents/{document_id}",
                    timeout=TIMEOUT,
                )
            except Exception:
                pass


test_start_document_analysis()