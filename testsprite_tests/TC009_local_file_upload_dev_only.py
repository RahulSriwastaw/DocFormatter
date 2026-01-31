import requests

BASE_URL = "http://localhost:5000"
TIMEOUT = 30


def test_local_file_upload_dev_only():
    # Path parameter for local file upload
    test_path = "test_upload_file.txt"

    # Attempt local file upload via PUT /api/uploads/local?path={test_path}
    url = f"{BASE_URL}/api/uploads/local"
    headers = {
        "Content-Type": "application/octet-stream"
    }

    # Prepare dummy file content
    file_content = b"Dummy file content for local upload test."

    params = {"path": test_path}
    try:
        response = requests.put(
            url, headers=headers, params=params, data=file_content, timeout=TIMEOUT
        )
        response.raise_for_status()
        assert response.status_code == 200, f"Expected status 200, got {response.status_code}"
    except requests.RequestException as e:
        raise AssertionError(f"Request failed: {e}")


test_local_file_upload_dev_only()