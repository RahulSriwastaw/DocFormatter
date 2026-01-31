import requests

BASE_URL = "http://localhost:5000"
DOCUMENTS_ENDPOINT = f"{BASE_URL}/api/documents"
HEADERS = {"Content-Type": "application/json"}
TIMEOUT = 30


def test_list_all_documents():
    # Create a new document to ensure there is at least one document in the list
    new_document_payload = {
        "originalFilename": "test_document.txt",
        "storagePath": "/storage/path/test_document.txt",
        "fileSize": 1234,
        "contentType": "text/plain"
    }
    created_document_id = None

    try:
        create_response = requests.post(
            DOCUMENTS_ENDPOINT,
            json=new_document_payload,
            headers=HEADERS,
            timeout=TIMEOUT
        )
        assert create_response.status_code == 201, f"Document creation failed with status {create_response.status_code}"
        created_document = create_response.json()
        # The API details do not specify response schema, but assuming the created document includes an 'id'
        created_document_id = created_document.get("id")
        assert isinstance(created_document_id, int), "Created document id is missing or invalid"

        # Now list all documents
        list_response = requests.get(
            DOCUMENTS_ENDPOINT,
            headers=HEADERS,
            timeout=TIMEOUT
        )
        assert list_response.status_code == 200, f"List documents failed with status {list_response.status_code}"
        documents = list_response.json()
        assert isinstance(documents, list), "Documents response is not a list"

        # Check that the created document is in the list
        found = any(doc.get("id") == created_document_id for doc in documents)
        assert found, "Created document is not present in the documents list"

        # Verify expected data structure for each document
        for doc in documents:
            assert isinstance(doc, dict), "Document item is not a dictionary"
            # Validate the presence and types of expected keys
            assert "id" in doc and isinstance(doc["id"], int), "Document missing 'id' or 'id' is not int"
            assert "originalFilename" in doc and isinstance(doc["originalFilename"], str), \
                "Document missing 'originalFilename' or not a string"
            assert "storagePath" in doc and isinstance(doc["storagePath"], str), \
                "Document missing 'storagePath' or not a string"
            assert "fileSize" in doc and isinstance(doc["fileSize"], int), \
                "Document missing 'fileSize' or not an int"
            assert "contentType" in doc and isinstance(doc["contentType"], str), \
                "Document missing 'contentType' or not a string"

    finally:
        # Cleanup by deleting the created document to not pollute data (if the API supports DELETE)
        if created_document_id is not None:
            try:
                del_response = requests.delete(
                    f"{DOCUMENTS_ENDPOINT}/{created_document_id}",
                    headers=HEADERS,
                    timeout=TIMEOUT
                )
                # It's okay if delete is not supported or fails here - best effort cleanup
            except Exception:
                pass


test_list_all_documents()