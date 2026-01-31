import { Check, AlertTriangle, XCircle, HelpCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";

interface VerificationBadgeProps {
    verificationStatus?: string | null;
    verificationDetails?: any;
}

export function VerificationBadge({ verificationStatus, verificationDetails }: VerificationBadgeProps) {
    if (!verificationStatus) {
        return null;
    }

    const getStatusConfig = () => {
        switch (verificationStatus) {
            case 'passed':
                return {
                    icon: Check,
                    label: 'Verified',
                    variant: 'default' as const,
                    className: 'bg-green-100 text-green-700 hover:bg-green-100',
                };
            case 'failed':
                return {
                    icon: AlertTriangle,
                    label: 'Content Mismatch',
                    variant: 'destructive' as const,
                    className: 'bg-red-100 text-red-700 hover:bg-red-100',
                };
            case 'error':
                return {
                    icon: XCircle,
                    label: 'Verification Error',
                    variant: 'secondary' as const,
                    className: 'bg-yellow-100 text-yellow-700 hover:bg-yellow-100',
                };
            default:
                return {
                    icon: HelpCircle,
                    label: 'Pending',
                    variant: "outline" as const,
                    className: '',
                };
        }
    };

    const config = getStatusConfig();
    const Icon = config.icon;

    const tooltipContent = verificationDetails ? (
        <div className="space-y-2">
            <div className="font-semibold">{verificationDetails.message}</div>
            {verificationDetails.details && (
                <div className="text-xs space-y-1">
                    <div>Words: {verificationDetails.details.original_word_count} → {verificationDetails.details.formatted_word_count}</div>
                    <div>Chars: {verificationDetails.details.original_char_count} → {verificationDetails.details.formatted_char_count}</div>
                    {verificationDetails.details.differences && verificationDetails.details.differences.length > 0 && (
                        <div className="mt-2">
                            <div className="font-semibold">Differences found:</div>
                            {verificationDetails.details.differences.slice(0, 3).map((diff: any, i: number) => (
                                <div key={i} className="text-xs mt-1">
                                    Line {diff.line_number}: "{diff.original.slice(0, 30)}..." → "{diff.formatted.slice(0, 30)}..."
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    ) : (
        <div>Content verification {verificationStatus}</div>
    );

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Badge variant={config.variant} className={`cursor-help ${config.className}`}>
                        <Icon className="w-3 h-3 mr-1" />
                        {config.label}
                    </Badge>
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                    {tooltipContent}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
