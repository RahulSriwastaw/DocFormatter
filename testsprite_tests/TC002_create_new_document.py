import requests

BASE_URL = "http://localhost:5000"
HEADERS = {"Content-Type": "application/json"}
TIMEOUT = 30

def test_create_new_document():
    url = f"{BASE_URL}/api/documents"
    payload = {
        "originalFilename": "test_document.docx",
        "storagePath": "/documents/test_document.docx",
        "fileSize": 1024,
        "contentType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    }
    try:
        response = requests.post(url, json=payload, headers=HEADERS, timeout=TIMEOUT)
        assert response.status_code == 201, f"Expected status code 201, got {response.status_code}"
        data = response.json()
        # Validate the presence and correctness of returned fields
        assert isinstance(data, dict), "Response body should be a JSON object"
        assert "originalFilename" in data and data["originalFilename"] == payload["originalFilename"]
        assert "storagePath" in data and data["storagePath"] == payload["storagePath"]
        assert "fileSize" in data and isinstance(data["fileSize"], int) and data["fileSize"] == payload["fileSize"]
        assert "contentType" in data and data["contentType"] == payload["contentType"]
        # Optionally validate that the response includes an 'id' or similar unique identifier
        assert "id" in data and isinstance(data["id"], int), "Response should include an integer 'id' field"
    except requests.RequestException as e:
        assert False, f"Request failed: {e}"

test_create_new_document()