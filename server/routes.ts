import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { ObjectStorageService, registerObjectStorageRoutes, objectStorageClient } from "./replit_integrations/object_storage";
import Anthropic from "@anthropic-ai/sdk";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import crypto from "crypto";

// Initialize Anthropic
const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

const objectStorage = new ObjectStorageService();

// Simple in-memory job store (Use Redis in production)
const batchJobs = new Map<string, {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  total: number;
  files: string[]; // Paths to formatted files
  error?: string;
}>();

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
      formatDocumentInternal(doc, options).catch(err => {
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

    const url = `/objects${doc.formattedStoragePath}`;
    res.json({ url });
  });

  app.delete(api.documents.delete.path, async (req, res) => {
    const id = Number(req.params.id);
    const doc = await storage.getDocument(id);
    if (!doc) {
      return res.status(404).json({ message: 'Document not found' });
    }
    await storage.deleteDocument(id);
    res.sendStatus(204);
  });

  app.post('/api/documents/:id/apply-template', async (req, res) => {
    const id = Number(req.params.id);
    const { templateId } = req.body;

    const doc = await storage.getDocument(id);
    if (!doc) {
      return res.status(404).json({ message: 'Document not found' });
    }

    const template = await storage.getTemplate(Number(templateId));
    if (!template) {
      return res.status(404).json({ message: 'Template not found' });
    }

    // Update document status and trigger formatting with template
    await storage.updateDocumentStatus(id, { status: 'formatting' });

    // Start async formatting with template
    formatDocumentWithTemplate(doc, template).catch(err => {
      console.error("Template application failed:", err);
      storage.updateDocumentStatus(id, {
        status: 'error',
        errorMessage: err instanceof Error ? err.message : String(err)
      });
    });

    res.json({ message: 'Template application started', status: 'formatting' });
  });

  app.get(api.templates.list.path, async (req, res) => {
    const templatesList = await storage.getTemplates();
    res.json(templatesList);
  });

  // === Batch Processing API ===

  app.post(api.batch.process.path, async (req, res) => {
    try {
      const { documentIds, options } = api.batch.process.input.parse(req.body);
      const jobId = crypto.randomUUID();

      batchJobs.set(jobId, {
        id: jobId,
        status: 'pending',
        progress: 0,
        total: documentIds.length,
        files: []
      });

      // Start processing in background
      processBatch(jobId, documentIds, options, batchJobs).catch(err => {
        console.error(`Batch job ${jobId} failed:`, err);
        const job = batchJobs.get(jobId);
        if (job) {
          job.status = 'failed';
          job.error = err.message;
        }
      });

      res.json({ jobId });
    } catch (err) {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.get(api.batch.status.path, (req, res) => {
    const job = batchJobs.get(String(req.params.jobId));
    if (!job) return res.status(404).json({ message: "Job not found" });

    res.json({
      status: job.status,
      progress: Math.floor((job.progress / job.total) * 100),
      message: job.error
    });
  });

  app.get(api.batch.download.path, async (req, res) => {
    const job = batchJobs.get(String(req.params.jobId));
    if (!job || job.status !== 'completed') {
      return res.status(404).json({ message: "Job not ready or not found" });
    }

    // Generate Zip
    try {
      const archiver = (await import("archiver")).default;
      const zipName = `batch_${job.id}.zip`;
      const tempDir = path.join(process.cwd(), "temp");
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);
      const zipPath = path.join(tempDir, zipName);

      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      await new Promise<void>((resolve, reject) => {
        output.on('close', resolve);
        archive.on('error', reject);
        archive.pipe(output);

        for (const filePath of job.files) {
          if (process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID) {
            const relPath = filePath.substring(1); // remove leading /
            const [bucket, ...rest] = relPath.split('/');
            const localAbsPath = path.join(process.cwd(), 'uploads', bucket, ...rest);
            if (fs.existsSync(localAbsPath)) {
              archive.file(localAbsPath, { name: path.basename(localAbsPath) });
            }
          }
        }
        archive.finalize();
      });

      const bucketName = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID!;
      const destFileName = `batch/${zipName}`;
      // Ensure batch dir exists in uploads
      const batchDir = path.join(process.cwd(), 'uploads', bucketName, 'batch');
      if (!fs.existsSync(batchDir)) fs.mkdirSync(batchDir, { recursive: true });

      fs.copyFileSync(zipPath, path.join(batchDir, zipName));
      // Cleanup temp zip
      fs.unlinkSync(zipPath);

      const url = `/objects/${bucketName}/${destFileName}`;
      res.json({ url });

    } catch (err) {
      console.error("Zip generation failed:", err);
      res.status(500).json({ message: "Failed to generate zip" });
    }
  });

  // Seed basic templates
  try {
    seedTemplates().catch(err => {
      console.warn("Failed to seed templates (Database connection likely missing):", err.message);
    });
  } catch (err) {
    console.warn("Failed to seed templates:", err);
  }

  return httpServer;
}

// === Helper Functions ===

async function processBatch(jobId: string, docIds: number[], options: any, jobStore: Map<string, any>) {
  const job = jobStore.get(jobId);
  if (!job) return;

  job.status = 'processing';

  // Concurrency limit
  const pLimit = (await import("p-limit")).default;
  const limit = pLimit(2); // Process 2 at a time

  await Promise.all(docIds.map(id => limit(async () => {
    try {
      const doc = await storage.getDocument(id);
      if (!doc) throw new Error(`Document ${id} not found`);

      const resultPath = await formatDocumentInternal(doc, options);
      if (resultPath) {
        job.files.push(resultPath);
      }

    } catch (e) {
      console.error(`Error processing doc ${id} in batch:`, e);
      job.status = 'completed';
    }
  })));

  job.status = 'completed';
}

throw new Error("Upload failed");

// Helper function to run content verification
async function verifyContent(originalPath: string, formattedPath: string): Promise<any> {
  const verifierPath = path.join(process.cwd(), "server", "scripts", "content-verifier.py");

  return new Promise((resolve, reject) => {
    const pyProcess = spawn("py", [verifierPath, originalPath, formattedPath]);
    let stdout = "";
    let stderr = "";

    pyProcess.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    pyProcess.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    pyProcess.on("close", (code) => {
      if (code === 0) {
        try {
          const report = JSON.parse(stdout);
          resolve(report);
        } catch (e) {
          reject(new Error(`Failed to parse verification report: ${e}`));
        }
      } else if (code === 1) {
        // Code 1 means verification failed but script ran successfully
        try {
          const report = JSON.parse(stdout);
          resolve(report);  // Still resolve with the failure report
        } catch (e) {
          reject(new Error(`Verification failed: ${stderr}`));
        }
      } else {
        reject(new Error(`Verification error: ${stderr}`));
      }
    });
  });
}

async function formatDocumentInternal(doc: any, options: any): Promise<string> {
  // 1. Download file to temp
  const tempDir = path.join(process.cwd(), "temp");
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);
  const inputFilePath = path.join(tempDir, `${doc.id}_input_${doc.originalFilename}`);
  const outputFilename = `formatted_${doc.originalFilename}`;
  const outputFilePath = path.join(tempDir, outputFilename);

  const file = await objectStorage.getObjectEntityFile(doc.storagePath);
  await file.download({ destination: inputFilePath });

  // 2. Run Python formatting script
  const scriptPath = path.join(process.cwd(), "server", "scripts", "formatter.py");

  let logoLocalPath = "";
  if (options.logoStoragePath) {
    const logoFile = await objectStorage.getObjectEntityFile(options.logoStoragePath);
    logoLocalPath = path.join(tempDir, `logo_${doc.id}.png`);
    await logoFile.download({ destination: logoLocalPath });
    options.logoLocalPath = logoLocalPath;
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
  const bucketName = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID!;
  const destFileName = `formatted/${doc.id}/${outputFilename}`;
  const bucket = objectStorageClient.bucket(bucketName);

  await bucket.upload(outputFilePath, {
    destination: destFileName,
  });

  const formattedStoragePath = `/${bucketName}/${destFileName}`;

  // 4. Verify Content Preservation
  let verificationReport;
  try {
    console.log("[Verification] Starting content verification...");
    verificationReport = await verifyContent(inputFilePath, outputFilePath);
    console.log("[Verification] Result:", verificationReport.status);

    await storage.updateDocumentStatus(doc.id, {
      status: 'completed',
      formattedStoragePath: formattedStoragePath,
      verificationStatus: verificationReport.verified ? 'passed' : 'failed',
      verificationDetails: verificationReport,
    });
  } catch (verifyError) {
    console.error("[Verification] Error:", verifyError);
    await storage.updateDocumentStatus(doc.id, {
      status: 'completed',
      formattedStoragePath: formattedStoragePath,
      verificationStatus: 'error',
      verificationDetails: { error: String(verifyError) },
    });
  }

  // Clean up
  if (fs.existsSync(inputFilePath)) fs.unlinkSync(inputFilePath);
  if (fs.existsSync(outputFilePath)) fs.unlinkSync(outputFilePath);
  if (logoLocalPath && fs.existsSync(logoLocalPath)) fs.unlinkSync(logoLocalPath);

  return formattedStoragePath;
}

async function formatDocumentWithTemplate(doc: any, template: any): Promise<string> {
  const tempDir = path.join(process.cwd(), "temp");
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);
  const inputFilePath = path.join(tempDir, `${doc.id}_template_input_${doc.originalFilename}`);
  const outputFilename = `${template.name.replace(/\s+/g, '_')}_${doc.originalFilename}`;
  const outputFilePath = path.join(tempDir, outputFilename);
  const templateScriptPath = path.join(tempDir, `template_${template.id}.py`);

  const file = await objectStorage.getObjectEntityFile(doc.storagePath);
  await file.download({ destination: inputFilePath });

  // Write template Python code to file
  const templateScript = `
from docx import Document
${template.pythonCode}

if __name__ == '__main__':
    import sys
    input_path = sys.argv[1]
    output_path = sys.argv[2]
    
    doc = Document(input_path)
    apply_template(doc)
    doc.save(output_path)
    print(f"Template applied successfully")
`;

  fs.writeFileSync(templateScriptPath, templateScript);

  // Run template Python script
  const args = [templateScriptPath, inputFilePath, outputFilePath];
  await runPythonScript(args);

  // Upload formatted file back to Object Storage
  const bucketName = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID!;
  const destFileName = `formatted/${doc.id}/${outputFilename}`;
  const bucket = objectStorageClient.bucket(bucketName);

  await bucket.upload(outputFilePath, {
    destination: destFileName,
  });

  const formattedStoragePath = `/${bucketName}/${destFileName}`;

  // 5. Verify Content Preservation
  let verificationReport;
  try {
    console.log("[Template Verification] Starting content verification...");
    verificationReport = await verifyContent(inputFilePath, outputFilePath);
    console.log("[Template Verification] Result:", verificationReport.status);

    await storage.updateDocumentStatus(doc.id, {
      status: 'completed',
      formattedStoragePath: formattedStoragePath,
      verificationStatus: verificationReport.verified ? 'passed' : 'failed',
      verificationDetails: verificationReport,
    });
  } catch (verifyError) {
    console.error("[Template Verification] Error:", verifyError);
    await storage.updateDocumentStatus(doc.id, {
      status: 'completed',
      formattedStoragePath: formattedStoragePath,
      verificationStatus: 'error',
      verificationDetails: { error: String(verifyError) },
    });
  }

  // Clean up
  if (fs.existsSync(inputFilePath)) fs.unlinkSync(inputFilePath);
  if (fs.existsSync(outputFilePath)) fs.unlinkSync(outputFilePath);
  if (fs.existsSync(templateScriptPath)) fs.unlinkSync(templateScriptPath);

  return formattedStoragePath;
}

async function analyzeDocument(doc: any) {
  try {
    const file = await objectStorage.getObjectEntityFile(doc.storagePath);
    const tempDir = path.join(process.cwd(), "temp");
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);
    const tempFilePath = path.join(tempDir, `${doc.id}_${doc.originalFilename}`);

    await file.download({ destination: tempFilePath });

    const textContent = await extractTextFromDoc(tempFilePath);

    // 3. Call Anthropic to analyze structure
    const prompt = `You are a document structure analyzer. Analyze this document and identify its structure with high precision.

Identify and classify EVERY element:

1. **Headers**: ALL CAPS, Title Case, numbering (1., 1.1, A., I.). Levels 1-9.
2. **Questions**: Numbered (Q1, 1., a)) or ending with '?'. Include question_number.
3. **Tables**: Detect separators (|, tabs, spaces). Include table_info: {has_header, rows, columns}.
4. **Lists**: Numbered (1., a), i)) or bulleted (-, *, •). Include list_type and list_level.
5. **Page Breaks**: Page indicators, form feeds, "---PAGE---".
6. **Formatting**: Code blocks, quotes, emphasis (ALL CAPS).
7. **Text**: Everything else.

**RETURN ONLY VALID JSON. NO markdown, NO explanations:**

{
  "structure_map": [
    {
      "line_index": 0,
      "type": "header" | "question" | "list_item" | "table" | "page_break" | "text",
      "text": "First 80 chars...",
      "level": 1-9,  // headers only
      "question_number": "Q1",  // questions only
      "list_type": "numbered" | "bullet",  // lists only
      "list_level": 1,  // lists only
      "table_info": {"has_header": true, "rows": 5, "columns": 3},  // tables only
      "formatting_hints": ["bold", "italic"]  // optional
    }
  ]
}

Rules: Analyze ALL lines (0-based index), be conservative (if unsure → "text"), ensure valid JSON.

Document (${textContent.split('\n').length} lines):
${textContent.substring(0, 20000)}
    `;

    const response = await anthropic.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 8192,  // Increased for larger documents
      messages: [{ role: "user", content: prompt }],
    });

    const aiText = response.content[0].type === 'text' ? response.content[0].text : "{}";

    // Robust JSON extraction
    let structureMap;
    try {
      structureMap = JSON.parse(aiText);
    } catch {
      const jsonMatch = aiText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          structureMap = JSON.parse(jsonMatch[0]);
        } catch {
          console.warn("JSON parse failed, using fallback");
          structureMap = { structure_map: [], parse_error: true, raw_response: aiText.substring(0, 500) };
        }
      } else {
        structureMap = { structure_map: [], parse_error: true, raw_response: aiText.substring(0, 500) };
      }
    }

    // Validate structure
    if (!structureMap.structure_map || !Array.isArray(structureMap.structure_map)) {
      structureMap = { ...structureMap, structure_map: structureMap.structure_map || [] };
    }

    console.log(`[AI Analysis] Identified ${structureMap.structure_map.length} elements`);

    await storage.updateDocumentStatus(doc.id, {
      status: 'analyzed',
      structureMap: structureMap
    });

    fs.unlinkSync(tempFilePath);

  } catch (error) {
    console.error("Analysis Error:", error);
    throw error;
  }
}

function runPythonScript(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const pyProcess = spawn("py", args);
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
    const pyProcess = spawn("py", [scriptPath, filePath]);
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
    // Academic Standard Template
    await storage.createTemplate({
      name: "Academic Standard",
      description: "Standard formatting for academic papers, thesis, and research documents with proper heading hierarchy and citations.",
      category: "academic",
      pythonCode: `
# Academic Standard Template
# Applies professional academic formatting

def apply_template(doc):
    from docx.shared import Pt, Inches
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    
    # Set document margins
    for section in doc.sections:
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1.25)
        section.right_margin = Inches(1.25)
    
    # Apply standard paragraph formatting
    for para in doc.paragraphs:
        if para.style.name.startswith('Heading'):
            # Center align headings
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
            para.runs[0].bold = True if para.runs else None
        elif para.style.name == 'Normal':
            # Body text: Times New Roman, 12pt, justified
            for run in para.runs:
                run.font.name = 'Times New Roman'
                run.font.size = Pt(12)
            para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            para.paragraph_format.line_spacing = 2.0  # Double spacing
`,
    });

    // Corporate Report Template
    await storage.createTemplate({
      name: "Corporate Report",
      description: "Professional report style with modern formatting, ideal for business documents, proposals, and presentations.",
      category: "corporate",
      pythonCode: `
# Corporate Report Template
# Modern professional business formatting

def apply_template(doc):
    from docx.shared import Pt, Inches, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    
    # Corporate color scheme (Blue theme)
    primary_color = RGBColor(0, 51, 102)  # Dark Blue
    
    # Margins
    for section in doc.sections:
        section.top_margin = Inches(0.75)
        section.bottom_margin = Inches(0.75)
        section.left_margin = Inches(1)
        section.right_margin = Inches(1)
    
    # Format headings with corporate style
    for para in doc.paragraphs:
        if para.style.name == 'Heading 1':
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
            for run in para.runs:
                run.font.name = 'Calibri'
                run.font.size = Pt(18)
                run.font.color.rgb = primary_color
                run.bold = True
        elif para.style.name == 'Heading 2':
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
            for run in para.runs:
                run.font.name = 'Calibri'
                run.font.size = Pt(14)
                run.font.color.rgb = primary_color
                run.bold = True
        elif para.style.name == 'Normal':
            for run in para.runs:
                run.font.name = 'Calibri'
                run.font.size = Pt(11)
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
`,
    });

    // Legal Document Template
    await storage.createTemplate({
      name: "Legal Document",
      description: "Formal legal document formatting with numbered sections and proper citation style.",
      category: "legal",
      pythonCode: `
# Legal Document Template
# Formal legal formatting with numbered sections

def apply_template(doc):
    from docx.shared import Pt, Inches
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    
    # Legal document margins
    for section in doc.sections:
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1.5)  # Wider for binding
        section.right_margin = Inches(1)
    
    # Format with legal standards
    for para in doc.paragraphs:
        if para.style.name.startswith('Heading'):
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
            for run in para.runs:
                run.font.name = 'Arial'
                run.font.size = Pt(12)
                run.bold = True
                run.all_caps = True
        elif para.style.name == 'Normal':
            for run in para.runs:
                run.font.name = 'Arial'
                run.font.size = Pt(11)
            para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
            para.paragraph_format.line_spacing = 1.5
`,
    });

    // Exam Paper Template
    await storage.createTemplate({
      name: "Exam Paper",
      description: "Standard exam paper formatting with question numbers, marks allocation, and proper spacing.",
      category: "academic",
      pythonCode: `
# Exam Paper Template
# Optimized for question papers with clear structure

def apply_template(doc):
    from docx.shared import Pt, Inches
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    
    # Compact margins for exam papers
    for section in doc.sections:
        section.top_margin = Inches(0.75)
        section.bottom_margin = Inches(0.75)
        section.left_margin = Inches(1)
        section.right_margin = Inches(1)
    
    # Format questions and content
    for para in doc.paragraphs:
        # Detect question numbers (Q1, Q.1, Question 1, etc.)
        text = para.text.strip()
        if text and (text[0].isdigit() or text.lower().startswith('q')):
            # Question formatting
            for run in para.runs:
                run.font.name = 'Arial'
                run.font.size = Pt(11)
                run.bold = True
            para.paragraph_format.space_before = Pt(6)
        elif para.style.name == 'Heading 1':
            # Paper title
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
            for run in para.runs:
                run.font.name = 'Arial'
                run.font.size = Pt(14)
                run.bold = True
        else:
            # Normal text
            for run in para.runs:
                run.font.name = 'Arial'
                run.font.size = Pt(10)
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
`,
    });

    // Newsletter Template
    await storage.createTemplate({
      name: "Newsletter",
      description: "Modern newsletter formatting with dynamic layout and visual hierarchy.",
      category: "corporate",
      pythonCode: `
# Newsletter Template
# Engaging layout for internal communications

def apply_template(doc):
    from docx.shared import Pt, Inches, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    
    # Newsletter margins
    for section in doc.sections:
        section.top_margin = Inches(0.5)
        section.bottom_margin = Inches(0.5)
        section.left_margin = Inches(0.75)
        section.right_margin = Inches(0.75)
    
    # Colorful, engaging formatting
    for para in doc.paragraphs:
        if para.style.name == 'Heading 1':
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
            for run in para.runs:
                run.font.name = 'Georgia'
                run.font.size = Pt(20)
                run.font.color.rgb = RGBColor(231, 76, 60)  # Red
                run.bold = True
        elif para.style.name == 'Heading 2':
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
            for run in para.runs:
                run.font.name = 'Georgia'
                run.font.size = Pt(14)
                run.font.color.rgb = RGBColor(52, 152, 219)  # Blue
                run.bold = True
        else:
            for run in para.runs:
                run.font.name = 'Georgia'
                run.font.size = Pt(11)
            para.alignment = WD_ALIGN_PARAGRAPH.LEFT
`,
    });

    console.log("✓ Seeded 5 default templates");
  }
}
