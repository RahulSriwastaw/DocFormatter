// PDF Download Endpoint - Add this to routes.ts after line 141

app.get('/api/documents/:id/download-pdf', async (req, res) => {
    const id = Number(req.params.id);
    const doc = await storage.getDocument(id);
    if (!doc) return res.status(404).json({ message: 'Document not found' });
    if (!doc.formattedStoragePath) return res.status(404).json({ message: 'Document not formatted yet' });

    try {
        const tempDir = path.join(process.cwd(), "temp");
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);

        const docxPath = path.join(tempDir, `${doc.id}_formatted.docx`);
        const pdfPath = path.join(tempDir, `${doc.id}_formatted.pdf`);

        const file = await objectStorage.getObjectEntityFile(doc.formattedStoragePath);
        await file.download({ destination: docxPath });

        const converterPath = path.join(process.cwd(), "server", "scripts", "pdf-converter.py");
        await runPythonScript([converterPath, docxPath, pdfPath]);

        const bucketName = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID!;
        const pdfFileName = `pdf/${doc.id}/${doc.originalFilename.replace('.docx', '.pdf')}`;
        const bucket = objectStorageClient.bucket(bucketName);

        await bucket.upload(pdfPath, { destination: pdfFileName });

        const pdfUrl = `/objects/${bucketName}/${pdfFileName}`;

        if (fs.existsSync(docxPath)) fs.unlinkSync(docxPath);
        if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);

        res.json({ url: pdfUrl });
    } catch (error) {
        console.error("PDF conversion error:", error);
        res.status(500).json({ message: 'PDF conversion failed', error: String(error) });
    }
});
