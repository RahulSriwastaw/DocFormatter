import requests

BASE_URL = "http://localhost:5000"
TIMEOUT = 30

def test_start_document_formatting():
    headers = {
        "Content-Type": "application/json"
    }

    document_payload = {
        "originalFilename": "sample.docx",
        "storagePath": "/documents/sample.docx",
        "fileSize": 1024,
        "contentType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }

    formatting_options = {
        "styles": {
            "font": "Arial",
            "size": 11,
            "color": "black"
        },
        "header": True,
        "footer": True,
        "applyPageNumbers": True
    }

    document_id = None

    try:
        # Create a new document
        create_resp = requests.post(f"{BASE_URL}/api/documents", json=document_payload, headers=headers, timeout=TIMEOUT)
        assert create_resp.status_code == 201, f"Expected 201 but got {create_resp.status_code}"
        created_doc = create_resp.json()
        document_id = created_doc.get("id")
        assert isinstance(document_id, int), "Document ID must be an integer"

        # Start document formatting with the given options
        format_resp = requests.post(f"{BASE_URL}/api/documents/{document_id}/format", json=formatting_options, headers=headers, timeout=TIMEOUT)
        assert format_resp.status_code == 200, f"Expected 200 but got {format_resp.status_code}"

        format_resp_json = format_resp.json()
        assert "message" in format_resp_json, "Response JSON missing 'message' field"
        assert "formatting started" in format_resp_json["message"].lower(), "Confirmation message does not indicate formatting started"

    finally:
        if document_id is not None:
            try:
                delete_resp = requests.delete(f"{BASE_URL}/api/documents/{document_id}", timeout=TIMEOUT)
                assert delete_resp.status_code in (200, 204), f"Expected 200 or 204 deleting document but got {delete_resp.status_code}"
            except Exception:
                pass

test_start_document_formatting()