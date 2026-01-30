import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { ObjectStorageService } from "./replit_integrations/object_storage";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import Anthropic from "@anthropic-ai/sdk";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

// Initialize Anthropic
const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

const objectStorage = new ObjectStorageService();

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Register object storage upload routes
  registerObjectStorageRoutes(app);

  // === Documents API ===

  app.get(api.documents.list.path, async (req, res) => {
    const docs = await storage.getDocuments();
    res.json(docs);
  });

  app.get(api.documents.get.path, async (req, res) => {
    const doc = await storage.getDocument(Number(req.params.id));
    if (!doc) {
      return res.status(404).json({ message: 'Document not found' });
    }
    res.json(doc);
  });

  app.post(api.documents.create.path, async (req, res) => {
    try {
      const input = api.documents.create.input.parse(req.body);
      // Verify storage path exists/is valid using object storage service if needed
      // For now, we trust the client's upload path from the previous step
      
      const doc = await storage.createDocument(input);
      res.status(201).json(doc);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.post(api.documents.analyze.path, async (req, res) => {
    const id = Number(req.params.id);
    const doc = await storage.getDocument(id);
    
    if (!doc) {
      return res.status(404).json({ message: 'Document not found' });
    }

    // Update status
    await storage.updateDocumentStatus(id, { status: 'analyzing' });

    // Start async analysis
    analyzeDocument(doc).catch(err => {
      console.error("Analysis failed:", err);
      storage.updateDocumentStatus(id, { 
        status: 'error', 
        errorMessage: err instanceof Error ? err.message : String(err) 
      });
    });

    res.json({ message: 'Analysis started', status: 'analyzing' });
  });

  app.post(api.documents.format.path, async (req, res) => {
    const id = Number(req.params.id);
    const doc = await storage.getDocument(id);
    
    if (!doc) {
      return res.status(404).json({ message: 'Document not found' });
    }

    try {
      const options = api.documents.format.input.parse(req.body);
      
      // Update status
      await storage.updateDocumentStatus(id, { status: 'formatting' });

      // Start async formatting
      formatDocument(doc, options).catch(err => {
        console.error("Formatting failed:", err);
        storage.updateDocumentStatus(id, { 
          status: 'error', 
          errorMessage: err instanceof Error ? err.message : String(err) 
        });
      });

      res.json({ message: 'Formatting started', status: 'formatting' });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.get(api.documents.download.path, async (req, res) => {
    const doc = await storage.getDocument(Number(req.params.id));
    if (!doc) {
      return res.status(404).json({ message: 'Document not found' });
    }
    
    if (!doc.formattedStoragePath) {
       return res.status(404).json({ message: 'Document not formatted yet' });
    }

    // Generate a signed URL for the formatted file
    // Note: The current ObjectStorageService implementation primarily serves via a proxy route
    // /objects/:path. So we return that URL.
    
    const url = `/objects${doc.formattedStoragePath}`;
    res.json({ url });
  });

  app.get(api.templates.list.path, async (req, res) => {
    const templatesList = await storage.getTemplates();
    res.json(templatesList);
  });
  
  // Seed basic templates
  seedTemplates();

  return httpServer;
}

async function analyzeDocument(doc: any) {
  try {
    // 1. Download file content from Object Storage
    // We need to access the file to read its text
    // Since we are server-side, we can read directly if we mounted it, 
    // but Object Storage is an API.
    // For now, we'll assume we can download it to a temp file.
    
    const file = await objectStorage.getObjectEntityFile(doc.storagePath);
    const tempDir = path.join(process.cwd(), "temp");
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);
    const tempFilePath = path.join(tempDir, `${doc.id}_${doc.originalFilename}`);
    
    await file.download({ destination: tempFilePath });
    
    // 2. Read text content (Basic extraction for AI context)
    // For DOCX, we might need a tool to extract text. 
    // We will use a simple python script to extract text for AI analysis
    const textContent = await extractTextFromDoc(tempFilePath);
    
    // 3. Call Anthropic to analyze structure
    const prompt = `
      Analyze the structure of the following document content. 
      Identify headers, sections, tables, and lists. 
      Return a JSON object with 'structure_map' describing the elements.
      Do NOT return the full text, just the structure.
      
      Document Content Preview:
      ${textContent.substring(0, 5000)}...
    `;

    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 4096,
      messages: [{ role: "user", content: prompt }],
    });

    const aiText = response.content[0].type === 'text' ? response.content[0].text : "{}";
    
    // Attempt to parse JSON from AI response (heuristic)
    const jsonMatch = aiText.match(/\{[\s\S]*\}/);
    const structureMap = jsonMatch ? JSON.parse(jsonMatch[0]) : { raw_analysis: aiText };
    
    // 4. Update Document
    await storage.updateDocumentStatus(doc.id, {
      status: 'analyzed',
      structureMap: structureMap
    });
    
    // Clean up temp file
    fs.unlinkSync(tempFilePath);

  } catch (error) {
    console.error("Analysis Error:", error);
    throw error;
  }
}

async function formatDocument(doc: any, options: any) {
  try {
    // 1. Download file to temp
    const tempDir = path.join(process.cwd(), "temp");
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);
    const inputFilePath = path.join(tempDir, `${doc.id}_input_${doc.originalFilename}`);
    const outputFilename = `formatted_${doc.originalFilename}`;
    const outputFilePath = path.join(tempDir, outputFilename);
    
    const file = await objectStorage.getObjectEntityFile(doc.storagePath);
    await file.download({ destination: inputFilePath });
    
    // 2. Run Python formatting script
    // We pass the structure map and options to the script
    const scriptPath = path.join(process.cwd(), "server", "scripts", "formatter.py");
    
    // If logo is present, we need to download it too
    let logoLocalPath = "";
    if (options.logoStoragePath) {
      const logoFile = await objectStorage.getObjectEntityFile(options.logoStoragePath);
      logoLocalPath = path.join(tempDir, `logo_${doc.id}.png`);
      await logoFile.download({ destination: logoLocalPath });
      options.logoLocalPath = logoLocalPath; // Pass local path to script
    }

    const args = [
      scriptPath,
      "--input", inputFilePath,
      "--output", outputFilePath,
      "--options", JSON.stringify(options),
      "--structure", JSON.stringify(doc.structureMap || {})
    ];

    await runPythonScript(args);

    // 3. Upload formatted file back to Object Storage
    const uploadUrl = await objectStorage.getObjectEntityUploadURL();
    // Parse path from uploadUrl to get bucket/object name
    // But wait, the uploadURL is a signed URL for PUT.
    // The ObjectStorageService doesn't expose a simple "upload local file" method easily 
    // wrapping the GCS client.
    // We can use the GCS client directly since we are on the server.
    
    // Extract bucket and object name from the upload URL logic or just generate a new path
    // Let's rely on the service to give us a path we can write to.
    // Actually, `objectStorageClient` is exported.
    
    const bucketName = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID!;
    const destFileName = `formatted/${doc.id}/${outputFilename}`;
    const bucket = objectStorageClient.bucket(bucketName);
    
    await bucket.upload(outputFilePath, {
      destination: destFileName,
    });
    
    const formattedStoragePath = `/${bucketName}/${destFileName}`;

    // 4. Update Document
    await storage.updateDocumentStatus(doc.id, {
      status: 'completed',
      formattedStoragePath: formattedStoragePath
    });

    // Clean up
    if (fs.existsSync(inputFilePath)) fs.unlinkSync(inputFilePath);
    if (fs.existsSync(outputFilePath)) fs.unlinkSync(outputFilePath);
    if (logoLocalPath && fs.existsSync(logoLocalPath)) fs.unlinkSync(logoLocalPath);

  } catch (error) {
    console.error("Formatting Error:", error);
    throw error;
  }
}

function runPythonScript(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const pyProcess = spawn("python3", args);
    
    let stderr = "";
    pyProcess.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    pyProcess.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Python script failed with code ${code}: ${stderr}`));
      } else {
        resolve();
      }
    });
  });
}

function extractTextFromDoc(filePath: string): Promise<string> {
  // Simple extraction using python-docx
  const script = `
import sys
from docx import Document

try:
    doc = Document(sys.argv[1])
    text = []
    for para in doc.paragraphs:
        text.append(para.text)
    print("\\n".join(text))
except Exception as e:
    print(str(e), file=sys.stderr)
    sys.exit(1)
  `;
  
  const scriptPath = path.join(process.cwd(), "temp", "extract_text.py");
  fs.writeFileSync(scriptPath, script);
  
  return new Promise((resolve, reject) => {
    const pyProcess = spawn("python3", [scriptPath, filePath]);
    let stdout = "";
    let stderr = "";
    
    pyProcess.stdout.on("data", data => stdout += data.toString());
    pyProcess.stderr.on("data", data => stderr += data.toString());
    
    pyProcess.on("close", code => {
      fs.unlinkSync(scriptPath);
      if (code !== 0) reject(new Error(stderr));
      else resolve(stdout);
    });
  });
}

async function seedTemplates() {
  const existing = await storage.getTemplates();
  if (existing.length === 0) {
    await storage.createTemplate({
      name: "Academic Standard",
      description: "Standard formatting for academic papers with headers and page numbers.",
      category: "academic",
      pythonCode: "def format(doc): pass", // Placeholder
      previewImageUrl: null
    });
    await storage.createTemplate({
      name: "Corporate Report",
      description: "Professional report style with cover page and branding.",
      category: "corporate",
      pythonCode: "def format(doc): pass",
      previewImageUrl: null
    });
  }
}

// Make sure objectStorageClient is imported or available if we use it directly
import { objectStorageClient } from "./replit_integrations/object_storage";
