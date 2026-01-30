import { useLocation } from "wouter";
import { Navigation, MobileNav } from "@/components/Navigation";
import { PageHeader } from "@/components/PageHeader";
import { ObjectUploader } from "@/components/ObjectUploader";
import { useCreateDocument } from "@/hooks/use-documents";
import { Button } from "@/components/ui/button";
import { Upload, FileText, ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";

export default function NewDocument() {
  const [, setLocation] = useLocation();
  const createDocument = useCreateDocument();

  const handleUploadComplete = async (result: any) => {
    // result comes from Uppy dashboard
    // We expect successful array of files
    const file = result.successful[0];
    
    if (file) {
      try {
        await createDocument.mutateAsync({
          originalFilename: file.name,
          storagePath: file.response.body.objectPath || `/uploads/${file.id}`, // Fallback if direct response differs
          fileSize: file.size,
          contentType: file.type,
        });
        setLocation("/dashboard");
      } catch (error) {
        console.error("Failed to create document record", error);
      }
    }
  };

  const getUploadParameters = async (file: any) => {
    const res = await fetch("/api/uploads/request-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: file.name,
        size: file.size,
        contentType: file.type,
      }),
    });
    
    const { uploadURL, objectPath } = await res.json();
    
    // Attach objectPath to file metadata for retrieval later
    file.meta = { ...file.meta, objectPath };
    
    return {
      method: "PUT",
      url: uploadURL,
      headers: { "Content-Type": file.type },
    };
  };

  return (
    <div className="min-h-screen bg-background md:pl-64 pb-20 md:pb-0">
      <Navigation />
      
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <Button 
          variant="ghost" 
          onClick={() => setLocation("/dashboard")}
          className="mb-6 pl-0 hover:bg-transparent hover:text-primary"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>

        <PageHeader 
          title="Upload Document" 
          description="Upload a Word document or text file to begin formatting."
        />

        <Card className="p-10 border-2 border-dashed border-border rounded-3xl bg-card/50 hover:bg-card hover:border-primary/50 transition-all duration-300">
          <div className="flex flex-col items-center text-center">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
              <Upload className="w-10 h-10 text-primary" />
            </div>
            
            <h3 className="text-2xl font-bold mb-3">Drop your file here</h3>
            <p className="text-muted-foreground max-w-md mb-8">
              Support for .docx, .txt, and markdown files. Max file size 10MB.
            </p>

            <ObjectUploader
              onGetUploadParameters={getUploadParameters}
              onComplete={handleUploadComplete}
              buttonClassName="hidden" // Hiding default button to use custom trigger if possible, but ObjectUploader renders its own button. 
              // We'll wrap it or style it. Since ObjectUploader accepts children:
            >
              <div className="px-8 py-4 bg-primary text-primary-foreground rounded-xl font-semibold shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all cursor-pointer flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Select Document
              </div>
            </ObjectUploader>
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
          {[
            { title: "Smart Analysis", desc: "AI understands your document structure automatically." },
            { title: "Safe & Secure", desc: "Enterprise-grade encryption for all your files." },
            { title: "Perfect Format", desc: "Professional templates applied in seconds." }
          ].map((item, i) => (
            <div key={i} className="bg-muted/30 p-6 rounded-2xl border border-border/50">
              <h4 className="font-semibold mb-2">{item.title}</h4>
              <p className="text-sm text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>
      </main>
      
      <MobileNav />
    </div>
  );
}
