import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { useDocument, useAnalyzeDocument, useFormatDocument } from "@/hooks/use-documents";
import { useTemplates } from "@/hooks/use-templates";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { ObjectUploader } from "@/components/ObjectUploader";
import TemplateSelector from "@/components/TemplateSelector";
import { VerificationBadge } from "@/components/VerificationBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { FileText, Wand2, Download, ChevronRight, Check, Image as ImageIcon, LayoutTemplate, Upload, FolderOutput, FileDown } from "lucide-react";
import { api, buildUrl } from "@shared/routes";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function DocumentDetail() {
  console.log("[DocumentDetail] Component rendering");

  const [match, params] = useRoute("/document/:id");
  console.log("[DocumentDetail] match:", match, "params:", params);

  const id = parseInt(params?.id || "0");
  console.log("[DocumentDetail] Parsed ID:", id);

  const { data: document, isLoading } = useDocument(id);
  console.log("[DocumentDetail] document:", document, "isLoading:", isLoading);

  const { data: templates } = useTemplates();
  console.log("[DocumentDetail] templates:", templates);

  const analyze = useAnalyzeDocument();
  const formatDoc = useFormatDocument();

  // Form State
  const [headerText, setHeaderText] = useState("");
  const [footerText, setFooterText] = useState("");
  const [templateId, setTemplateId] = useState<string>("");
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [logoPath, setLogoPath] = useState<string | undefined>(undefined);
  const [logoPosition, setLogoPosition] = useState<'left' | 'center' | 'right'>('right');
  const [logoOpacity, setLogoOpacity] = useState(100);
  const [logoSize, setLogoSize] = useState(1.0);
  const [logoFirstPageOnly, setLogoFirstPageOnly] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | undefined>(undefined);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Apply template mutation
  const applyTemplate = useMutation({
    mutationFn: async () => {
      if (!selectedTemplateId) throw new Error("No template selected");
      const res = await fetch(`/api/documents/${id}/apply-template`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: selectedTemplateId }),
      });
      if (!res.ok) throw new Error('Failed to apply template');
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Template Applied", description: "Document is being formatted with the selected template." });
      queryClient.invalidateQueries({ queryKey: [api.documents.get.path, id] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Trigger analysis if just uploaded
  useEffect(() => {
    if (document?.status === "uploaded" && !analyze.isPending) {
      // Auto start analysis? Or waiting for user. Let's make it manual for clarity
      // analyze.mutate(id);
    }
  }, [document?.status]);

  if (isLoading || !document) {
    console.log("[DocumentDetail] Showing skeleton - isLoading:", isLoading, "document:", document);
    return <DetailSkeleton />;
  }

  console.log("[DocumentDetail] Rendering main content");

  const isProcessing = ["analyzing", "formatting"].includes(document.status);
  const isReadyToFormat = document.status === "analyzed" || document.status === "completed";
  const isCompleted = document.status === "completed";

  const handleFormat = () => {
    formatDoc.mutate({
      id,
      options: {
        templateId: parseInt(templateId),
        headerText,
        footerText,
        includePageNumbers,
        logoStoragePath: logoPath,
        logoPosition,
        logoOpacity,
        logoSize,
        logoFirstPageOnly,
      }
    });
  };

  const handleDownload = async () => {
    try {
      const url = buildUrl(api.documents.download.path, { id });
      const res = await fetch(url);
      if (!res.ok) throw new Error("Download failed");
      const data = await res.json();
      window.open(data.url, "_blank");
    } catch (e) {
      console.error(e);
    }
  };

  const handleDownloadPDF = async () => {
    try {
      const res = await fetch(`/api/documents/${id}/download-pdf`);
      if (!res.ok) throw new Error("PDF download failed");
      const data = await res.json();
      window.open(data.url, "_blank");
    } catch (e) {
      console.error(e);
      toast({ title: "Error", description: "Failed to generate PDF", variant: "destructive" });
    }
  };

  const handleLogoUpload = async (result: any) => {
    const file = result.successful[0];
    if (file) {
      // Assuming response body has objectPath like our upload hook
      setLogoPath(file.response.body.objectPath);
    }
  };

  // Fix blank screen: Check if document is loading or not found
  if (isLoading) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <div className="space-y-6">
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </main>
    );
  }

  if (!document) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <div className="text-center py-12">
          <h2 className="text-2xl font-bold">Document not found</h2>
          <p className="text-muted-foreground mt-2">The document you're looking for doesn't exist.</p>
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <PageHeader
          title="Document Studio"
          description={document.originalFilename}
        >
          <div className="flex items-center gap-3">
            <StatusBadge status={document.status as any} />
            <VerificationBadge
              verificationStatus={document.verificationStatus}
              verificationDetails={document.verificationDetails}
            />
            {isCompleted && (
              <>
                <Button onClick={handleDownload} className="rounded-xl shadow-lg shadow-primary/20">
                  <Download className="w-4 h-4 mr-2" />
                  Download DOCX
                </Button>
                <Button onClick={handleDownloadPDF} variant="outline" className="rounded-xl">
                  <FileDown className="w-4 h-4 mr-2" />
                  Download PDF
                </Button>
              </>
            )}
          </div>
        </PageHeader>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Controls */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="rounded-2xl shadow-sm border-border">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Wand2 className="w-5 h-5 text-primary" />
                  Formatting Options
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Template</Label>
                  <Select value={templateId} onValueChange={setTemplateId} disabled={!isReadyToFormat}>
                    <SelectTrigger className="rounded-xl">
                      <SelectValue placeholder="Select a style" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates?.map(t => (
                        <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Header Text</Label>
                  <Input
                    value={headerText}
                    onChange={e => setHeaderText(e.target.value)}
                    placeholder="Company Confidential"
                    className="rounded-xl"
                    disabled={!isReadyToFormat}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Footer Text</Label>
                  <Input
                    value={footerText}
                    onChange={e => setFooterText(e.target.value)}
                    placeholder="Page {page}"
                    className="rounded-xl"
                    disabled={!isReadyToFormat}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Logo</Label>
                  {logoPath ? (
                    <div className="flex items-center gap-2 p-3 bg-muted rounded-xl text-sm">
                      <ImageIcon className="w-4 h-4 text-muted-foreground" />
                      <span className="truncate flex-1">Logo uploaded</span>
                      <Button variant="ghost" size="sm" onClick={() => setLogoPath(undefined)}>Remove</Button>
                    </div>
                  ) : (
                    // <ObjectUploader ...>
                    <div className="w-full border-2 border-dashed border-border rounded-xl p-4 text-center cursor-pointer hover:bg-muted/50 transition-colors">
                      <UploadIcon />
                      <span className="text-xs text-muted-foreground mt-2 block">Upload Disabled (Debug)</span>
                    </div>
                    // </ObjectUploader>
                  )}
                </div>

                <div className="flex items-center space-x-2 pt-2">
                  <Checkbox
                    id="page-numbers"
                    checked={includePageNumbers}
                    onCheckedChange={(c) => setIncludePageNumbers(!!c)}
                    disabled={!isReadyToFormat}
                  />
                  <Label htmlFor="page-numbers" className="cursor-pointer">Include page numbers</Label>
                </div>

                <Separator />

                {document.status === "uploaded" ? (
                  <Button
                    className="w-full rounded-xl py-6 text-lg shadow-lg shadow-primary/25"
                    onClick={() => analyze.mutate(id)}
                    disabled={analyze.isPending}
                  >
                    {analyze.isPending ? "Analyzing..." : "Start AI Analysis"}
                  </Button>
                ) : (
                  <Button
                    className="w-full rounded-xl py-6 text-lg shadow-lg shadow-primary/25"
                    onClick={handleFormat}
                    disabled={!isReadyToFormat || formatDoc.isPending || !templateId}
                  >
                    {formatDoc.isPending ? "Formatting..." : "Apply Formatting"}
                  </Button>
                )}

              </CardContent>
            </Card>
          </div>

          {/* Right Column: Visualization/Preview */}
          <div className="lg:col-span-2 space-y-6">
            {/* Template Selector - Show for analyzed documents */}
            {isReadyToFormat && templates && templates.length > 0 && (
              <Card className="rounded-2xl shadow-sm border-border">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <LayoutTemplate className="w-5 h-5 text-primary" />
                    Quick Apply Template
                  </CardTitle>
                  <CardDescription>
                    Apply professional formatting instantly
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <TemplateSelector
                    templates={templates}
                    selectedTemplateId={selectedTemplateId}
                    onSelect={setSelectedTemplateId}
                    onApply={() => applyTemplate.mutate()}
                    isApplying={applyTemplate.isPending}
                  />
                </CardContent>
              </Card>
            )}

            <Tabs defaultValue="structure" className="w-full">
              <TabsList className="w-full justify-start p-1 bg-muted/50 rounded-xl mb-4">
                <TabsTrigger value="structure" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">Structure Map</TabsTrigger>
                <TabsTrigger value="code" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">Generated Code</TabsTrigger>
                {document.formattedStoragePath && (
                  <TabsTrigger value="preview" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm">Result Preview</TabsTrigger>
                )}
              </TabsList>

              <TabsContent value="structure" className="mt-0">
                <Card className="rounded-2xl border-border min-h-[500px] overflow-hidden">
                  <CardHeader className="border-b bg-muted/30">
                    <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">Document Analysis</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    {document.structureMap ? (
                      <StructureVisualizer data={document.structureMap} />
                    ) : (
                      <div className="flex flex-col items-center justify-center h-[400px] text-muted-foreground">
                        <LayoutTemplate className="w-16 h-16 mb-4 opacity-20" />
                        <p>No analysis data yet.</p>
                        {document.status === "uploaded" && (
                          <p className="text-sm mt-2">Click "Start AI Analysis" to begin.</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="code" className="mt-0">
                <Card className="rounded-2xl border-border min-h-[500px] bg-[#1e1e1e] text-white overflow-hidden">
                  <CardHeader className="border-b border-white/10 bg-white/5">
                    <CardTitle className="text-sm font-medium uppercase tracking-wider text-white/70">Python Engine</CardTitle>
                  </CardHeader>
                  <ScrollArea className="h-[500px] p-6 font-mono text-sm">
                    {document.generatedPythonCode ? (
                      <pre>{document.generatedPythonCode}</pre>
                    ) : (
                      <div className="text-white/30 italic">Code generation pending...</div>
                    )}
                  </ScrollArea>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </main>
    </>
  );
}

function UploadIcon() {
  return (
    <div className="flex justify-center">
      <div className="bg-primary/10 p-2 rounded-full">
        <Upload className="w-4 h-4 text-primary" />
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <Skeleton className="h-12 w-1/2 mb-4" />
      <Skeleton className="h-6 w-1/4 mb-12" />
      <div className="grid grid-cols-3 gap-8">
        <Skeleton className="col-span-1 h-[600px] rounded-2xl" />
        <Skeleton className="col-span-2 h-[600px] rounded-2xl" />
      </div>
    </div>
  );
}

// Simple recursive visualizer for the structure map
function StructureVisualizer({ data }: { data: any }) {
  if (!data) return null;

  return (
    <ScrollArea className="h-[500px] p-6 bg-slate-50">
      <div className="space-y-2">
        {Object.entries(data).map(([key, value]) => (
          <div key={key} className="bg-white p-3 rounded-lg border shadow-sm">
            <span className="font-semibold text-primary">{key}:</span>
            <span className="ml-2 text-muted-foreground font-mono text-xs">
              {typeof value === 'object' ? JSON.stringify(value).slice(0, 50) + "..." : String(value)}
            </span>
          </div>
        ))}
        {/* Placeholder for complex tree visualization */}
        <div className="flex items-center gap-2 p-2 text-sm text-muted-foreground mt-4">
          <Check className="w-4 h-4 text-green-500" />
          <span>Structure successfully extracted</span>
        </div>
      </div>
    </ScrollArea>
  );
}
