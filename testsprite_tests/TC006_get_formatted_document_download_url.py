import requests


BASE_URL = "http://localhost:5000"
TIMEOUT = 30


def test_get_formatted_document_download_url():
    headers = {
        "Content-Type": "application/json"
    }
    document_payload = {
        "originalFilename": "test-document.docx",
        "storagePath": "documents/test-document.docx",
        "fileSize": 1024,
        "contentType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }

    document_id = None

    try:
        # Create a new document to use its ID
        create_resp = requests.post(
            f"{BASE_URL}/api/documents",
            json=document_payload,
            headers=headers,
            timeout=TIMEOUT
        )
        assert create_resp.status_code == 201, f"Expected 201 on document creation but got {create_resp.status_code}"
        created_doc = create_resp.json()
        # Expecting an 'id' attribute in response
        assert "id" in created_doc, "Response JSON missing 'id' field"
        document_id = created_doc["id"]

        # Start document formatting (required before download URL is available)
        format_resp = requests.post(
            f"{BASE_URL}/api/documents/{document_id}/format",
            json={},  # PRD allows optional formatting options
            headers=headers,
            timeout=TIMEOUT
        )
        assert format_resp.status_code == 200, f"Expected 200 on document format but got {format_resp.status_code}"

        # Now request the formatted document download URL
        download_url_resp = requests.get(
            f"{BASE_URL}/api/documents/{document_id}/download",
            headers=headers,
            timeout=TIMEOUT
        )
        assert download_url_resp.status_code == 200, f"Expected 200 but got {download_url_resp.status_code}"
        data = download_url_resp.json()
        # Validate the response JSON contains a valid URL
        assert "url" in data, "Response JSON missing 'url' field for download"
        url = data["url"]
        assert isinstance(url, str) and url.startswith("http"), "Download url is invalid or missing"

    finally:
        # Cleanup skipped because DELETE /api/documents/{id} is not supported
        pass


test_get_formatted_document_download_url()
