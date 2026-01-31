import { Check, FileText, Building2, Scale, GraduationCap, Newspaper } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Template {
    id: number;
    name: string;
    description: string;
    category: string;
    pythonCode?: string;
    previewImageUrl?: string;
}

interface TemplateSelectorProps {
    templates: Template[];
    selectedTemplateId?: number;
    onSelect: (templateId: number) => void;
    onApply: () => void;
    isApplying?: boolean;
}

const categoryIcons: Record<string, any> = {
    academic: GraduationCap,
    corporate: Building2,
    legal: Scale,
};

const categoryColors: Record<string, string> = {
    academic: "bg-blue-100 text-blue-700",
    corporate: "bg-purple-100 text-purple-700",
    legal: "bg-amber-100 text-amber-700",
};

export default function TemplateSelector({
    templates,
    selectedTemplateId,
    onSelect,
    onApply,
    isApplying = false,
}: TemplateSelectorProps) {
    const groupedTemplates = templates.reduce((acc, template) => {
        if (!acc[template.category]) {
            acc[template.category] = [];
        }
        acc[template.category].push(template);
        return acc;
    }, {} as Record<string, Template[]>);

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold">Apply Template</h3>
                    <p className="text-sm text-muted-foreground">Choose a pre-built formatting template</p>
                </div>
                {selectedTemplateId && (
                    <Button onClick={onApply} disabled={isApplying}>
                        {isApplying ? "Applying..." : "Apply Selected Template"}
                    </Button>
                )}
            </div>

            <ScrollArea className="h-[400px] pr-4">
                <div className="space-y-6">
                    {Object.entries(groupedTemplates).map(([category, categoryTemplates]) => {
                        const Icon = categoryIcons[category] || FileText;
                        const colorClass = categoryColors[category] || "bg-gray-100 text-gray-700";

                        return (
                            <div key={category} className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <Badge className={colorClass}>
                                        <Icon className="w-3 h-3 mr-1" />
                                        {category.charAt(0).toUpperCase() + category.slice(1)}
                                    </Badge>
                                    <span className="text-xs text-muted-foreground">
                                        {categoryTemplates.length} template{categoryTemplates.length > 1 ? 's' : ''}
                                    </span>
                                </div>

                                <div className="grid gap-3">
                                    {categoryTemplates.map((template) => (
                                        <Card
                                            key={template.id}
                                            className={`cursor-pointer transition-all hover:shadow-md ${selectedTemplateId === template.id
                                                    ? "ring-2 ring-primary border-primary"
                                                    : ""
                                                }`}
                                            onClick={() => onSelect(template.id)}
                                        >
                                            <CardHeader className="pb-3">
                                                <div className="flex items-start justify-between">
                                                    <div className="flex-1">
                                                        <CardTitle className="text-sm flex items-center gap-2">
                                                            {template.name}
                                                            {selectedTemplateId === template.id && (
                                                                <Check className="w-4 h-4 text-primary" />
                                                            )}
                                                        </CardTitle>
                                                        <CardDescription className="text-xs mt-1">
                                                            {template.description}
                                                        </CardDescription>
                                                    </div>
                                                </div>
                                            </CardHeader>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </ScrollArea>

            {templates.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                    <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No templates available</p>
                </div>
            )}
        </div>
    );
}
