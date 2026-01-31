// Test if the document API returns valid parseable data
async function testDocApi() {
    try {
        const res = await fetch("http://localhost:5000/api/documents/8");
        console.log("Status:", res.status);

        const text = await res.text();
        console.log("Raw response:", text);

        const parsed = JSON.parse(text);
        console.log("Parsed JSON:", parsed);

        // Try Zod parsing
        const { z } = await import("zod");
        const schema = z.object({
            id: z.number(),
            originalFilename: z.string(),
            storagePath: z.string(),
            fileSize: z.number(),
            contentType: z.string(),
            status: z.enum(["uploaded", "analyzing", "analyzed", "formatting", "completed", "error"]),
            errorMessage: z.string().nullish(),
            structureMap: z.any().nullish(),
            generatedPythonCode: z.string().nullish(),
            formattedStoragePath: z.string().nullish(),
            createdAt: z.string().or(z.date()).nullish(),
        });

        const zodResult = schema.safeParse(parsed);
        if (!zodResult.success) {
            console.log("Zod validation FAILED:");
            console.log(zodResult.error.issues);
        } else {
            console.log("Zod validation PASSED");
        }
    } catch (e: any) {
        console.error("Error:", e.message);
    }
}

testDocApi();
