import requests

BASE_URL = "http://localhost:5000"
TIMEOUT = 30

def test_request_upload_url():
    url = f"{BASE_URL}/api/uploads/request-url"
    headers = {"Content-Type": "application/json"}
    response = None
    try:
        response = requests.post(url, headers=headers, timeout=TIMEOUT)  # No payload sent
        assert response.status_code == 200, f"Expected status 200, got {response.status_code}"
        data = response.json()
        assert "uploadUrl" in data and isinstance(data["uploadUrl"], str) and data["uploadUrl"], "Missing or invalid 'uploadUrl'"
        assert "path" in data and isinstance(data["path"], str) and data["path"], "Missing or invalid 'path'"
    except requests.RequestException as e:
        assert False, f"Request failed: {e}"
    except ValueError:
        assert False, "Response is not valid JSON"


test_request_upload_url()
