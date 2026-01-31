import type { Express } from "express";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";

/**
 * Register object storage routes for file uploads.
 *
 * This provides example routes for the presigned URL upload flow:
 * 1. POST /api/uploads/request-url - Get a presigned URL for uploading
 * 2. The client then uploads directly to the presigned URL
 *
 * IMPORTANT: These are example routes. Customize based on your use case:
 * - Add authentication middleware for protected uploads
 * - Add file metadata storage (save to database after upload)
 * - Add ACL policies for access control
 */
export function registerObjectStorageRoutes(app: Express): void {
  const objectStorageService = new ObjectStorageService();

  /**
   * Request a presigned URL for file upload.
   *
   * Request body (JSON):
   * {
   *   "name": "filename.jpg",
   *   "size": 12345,
   *   "contentType": "image/jpeg"
   * }
   *
   * Response:
   * {
   *   "uploadURL": "https://storage.googleapis.com/...",
   *   "objectPath": "/objects/uploads/uuid"
   * }
   *
   * IMPORTANT: The client should NOT send the file to this endpoint.
   * Send JSON metadata only, then upload the file directly to uploadURL.
   */
  app.post("/api/uploads/request-url", async (req, res) => {
    try {
      const { name, size, contentType } = req.body;

      if (!name) {
        return res.status(400).json({
          error: "Missing required field: name",
        });
      }

      const uploadURL = await objectStorageService.getObjectEntityUploadURL();

      // Extract object path from the presigned URL for later reference
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      res.json({
        uploadURL,
        objectPath,
        // Echo back the metadata for client convenience
        metadata: { name, size, contentType },
      });
    } catch (error) {
      console.error("Error generating upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  /**
   * Serve uploaded objects.
   *
   * GET /objects/:objectPath(*)
   *
   * This serves files from object storage. For public files, no auth needed.
   * For protected files, add authentication middleware and ACL checks.
   */
  app.get(/^\/objects\/(.*)/, async (req, res) => {
    try {
      const objectPath = req.params[0];
      const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
      await objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error serving object:", error);
      if (error instanceof ObjectNotFoundError) {
        return res.status(404).json({ error: "Object not found" });
      }
      return res.status(500).json({ error: "Failed to serve object" });
    }
  });
  /**
   * Local upload handler (Mock for GCS signed URL)
   */
  app.put("/api/uploads/local", async (req, res) => {
    try {
      const targetPath = req.query.path as string;
      if (!targetPath) {
        return res.status(400).json({ error: "Missing path query param" });
      }

      // Ensure directory exists
      const fs = await import("fs");
      const path = await import("path");
      const { bucketName, objectName } = parseObjectPathForLocal(targetPath);

      // We need to map the bucketName/objectName back to a local path
      // In localStorage.ts, MockBucket uses process.cwd()/uploads/<bucketName>
      const localBasePath = path.join(process.cwd(), "uploads", bucketName);
      const localFilePath = path.join(localBasePath, objectName);
      const localDir = path.dirname(localFilePath);

      if (!fs.existsSync(localDir)) {
        fs.mkdirSync(localDir, { recursive: true });
      }

      const writeStream = fs.createWriteStream(localFilePath);
      req.pipe(writeStream);

      writeStream.on("finish", () => {
        res.status(200).json({ success: true });
      });

      writeStream.on("error", (err) => {
        console.error("File write error:", err);
        res.status(500).json({ error: "Failed to write file" });
      });

    } catch (error) {
      console.error("Local upload error:", error);
      res.status(500).json({ error: "Failed to upload file locally" });
    }
  });

  function parseObjectPathForLocal(pathStr: string) {
    // Expecting /bucket/object/path
    if (!pathStr.startsWith("/")) pathStr = "/" + pathStr;
    const parts = pathStr.split("/");
    // parts[0] is empty, parts[1] is bucket
    return {
      bucketName: parts[1],
      objectName: parts.slice(2).join("/")
    };
  }

}

