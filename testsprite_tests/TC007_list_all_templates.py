import requests

BASE_URL = "http://localhost:5000"
TIMEOUT = 30
HEADERS = {
    'Accept': 'application/json'
}

def test_list_all_templates():
    url = f"{BASE_URL}/api/templates"
    try:
        response = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        response.raise_for_status()
        assert response.status_code == 200, f"Expected status code 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list), f"Expected response to be a list but got {type(data).__name__}"
    except requests.exceptions.RequestException as e:
        assert False, f"Request failed: {e}"

test_list_all_templates()