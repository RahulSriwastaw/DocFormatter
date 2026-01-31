import { useState } from "react";
import { useDocuments } from "@/hooks/use-documents";
import { useTemplates } from "@/hooks/use-templates";
import { useBatchProcess, useBatchStatus, useBatchDownload } from "@/hooks/use-batch";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/StatusBadge";
import { FileText, Layers, Download, Loader2, Check } from "lucide-react";
import { format } from "date-fns";

export default function BatchProcessing() {
    const { data: documents } = useDocuments();
    const { data: templates } = useTemplates();
    const processBatch = useBatchProcess();

    const [selectedDocs, setSelectedDocs] = useState<number[]>([]);
    const [templateId, setTemplateId] = useState<string>("");
    const [headerText, setHeaderText] = useState("");
    const [footerText, setFooterText] = useState("");

    const [activeJobId, setActiveJobId] = useState<string | null>(null);
    const { data: batchStatus } = useBatchStatus(activeJobId);
    const { data: downloadData } = useBatchDownload(
        batchStatus?.status === 'completed' ? activeJobId : null
    );

    const toggleDoc = (id: number) => {
        if (selectedDocs.includes(id)) {
            setSelectedDocs(selectedDocs.filter(d => d !== id));
        } else {
            setSelectedDocs([...selectedDocs, id]);
        }
    };

    const toggleAll = () => {
        if (documents && selectedDocs.length === documents.length) {
            setSelectedDocs([]);
        } else if (documents) {
            setSelectedDocs(documents.map(d => d.id));
        }
    };

    const handleProcess = async () => {
        if (!templateId || selectedDocs.length === 0) return;

        try {
            const result = await processBatch.mutateAsync({
                documentIds: selectedDocs,
                options: {
                    templateId: parseInt(templateId),
                    headerText,
                    footerText,
                    includePageNumbers: true
                }
            });
            setActiveJobId(result.jobId);
        } catch (e) {
            console.error(e);
        }
    };

    const isProcessing = batchStatus ? ["pending", "processing"].includes(batchStatus.status) : false;
    const isCompleted = batchStatus?.status === 'completed';

    return (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
            <PageHeader
                title="Batch Processing"
                description="Format multiple documents at once."
            >
                {isCompleted && downloadData ? (
                    <Button
                        className="rounded-xl shadow-lg shadow-green-500/20 bg-green-600 hover:bg-green-700"
                        onClick={() => window.open(downloadData.url, "_blank")}
                    >
                        <Download className="w-4 h-4 mr-2" />
                        Download Batch (ZIP)
                    </Button>
                ) : (
                    <Button
                        className="rounded-xl shadow-lg shadow-primary/20"
                        disabled={selectedDocs.length === 0 || !templateId || isProcessing}
                        onClick={handleProcess}
                    >
                        {isProcessing ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Processing {batchStatus?.progress}%
                            </>
                        ) : (
                            <>
                                <Layers className="w-4 h-4 mr-2" />
                                Process {selectedDocs.length} Documents
                            </>
                        )}
                    </Button>
                )}
            </PageHeader>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-4">
                    <Card className="rounded-2xl border-border">
                        <div className="p-4 border-b border-border flex items-center gap-4 bg-muted/30 rounded-t-2xl">
                            <Checkbox
                                checked={documents && documents.length > 0 && selectedDocs.length === documents.length}
                                onCheckedChange={toggleAll}
                            />
                            <span className="font-medium text-sm text-muted-foreground">Select All</span>
                        </div>

                        <div className="divide-y divide-border">
                            {documents?.map(doc => (
                                <div key={doc.id} className="p-4 flex items-center gap-4 hover:bg-muted/30 transition-colors">
                                    <Checkbox
                                        checked={selectedDocs.includes(doc.id)}
                                        onCheckedChange={() => toggleDoc(doc.id)}
                                    />
                                    <div className="bg-primary/5 p-2 rounded-lg">
                                        <FileText className="w-5 h-5 text-primary" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-medium truncate">{doc.originalFilename}</p>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <span>{(doc.fileSize / 1024).toFixed(1)} KB</span>
                                            <span>•</span>
                                            <span>{format(new Date(doc.createdAt || new Date()), "MMM d, yyyy")}</span>
                                        </div>
                                    </div>
                                    <StatusBadge status={doc.status as any} />
                                </div>
                            ))}
                            {(!documents || documents.length === 0) && (
                                <div className="p-8 text-center text-muted-foreground">
                                    No documents found. Upload some first!
                                </div>
                            )}
                        </div>
                    </Card>
                </div>

                <div className="lg:col-span-1 space-y-6">
                    <Card className="rounded-2xl border-border p-6 space-y-6 sticky top-24">
                        <h3 className="font-bold text-lg">Batch Settings</h3>

                        <div className="space-y-2">
                            <Label>Template (Required)</Label>
                            <Select value={templateId} onValueChange={setTemplateId} disabled={!!isProcessing}>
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
                                disabled={!!isProcessing}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Footer Text</Label>
                            <Input
                                value={footerText}
                                onChange={e => setFooterText(e.target.value)}
                                placeholder="Page {page}"
                                className="rounded-xl"
                                disabled={!!isProcessing}
                            />
                        </div>

                        {activeJobId && (
                            <div className="bg-muted p-4 rounded-xl space-y-3">
                                <div className="flex justify-between text-sm font-medium">
                                    <span>Status</span>
                                    <span className="capitalize">{batchStatus?.status || 'Waiting...'}</span>
                                </div>
                                <div className="w-full bg-background rounded-full h-2 overflow-hidden">
                                    <div
                                        className="bg-primary h-full transition-all duration-500"
                                        style={{ width: `${batchStatus?.progress || 0}%` }}
                                    />
                                </div>
                                {isCompleted && (
                                    <div className="flex items-center gap-2 text-green-600 text-sm">
                                        <Check className="w-4 h-4" />
                                        <span>Processing Complete</span>
                                    </div>
                                )}
                                {batchStatus?.message && (
                                    <div className="text-destructive text-sm">{batchStatus.message}</div>
                                )}
                            </div>
                        )}
                    </Card>
                </div>
            </div>
        </main>
    );
}
