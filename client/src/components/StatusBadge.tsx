import { cn } from "@/lib/utils";
import { CheckCircle2, Clock, FileText, AlertCircle, Loader2 } from "lucide-react";

type Status = "uploaded" | "analyzing" | "analyzed" | "formatting" | "completed" | "error";

interface StatusBadgeProps {
  status: Status;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = {
    uploaded: {
      label: "Uploaded",
      icon: FileText,
      style: "bg-blue-50 text-blue-700 border-blue-200",
    },
    analyzing: {
      label: "Analyzing...",
      icon: Loader2,
      style: "bg-purple-50 text-purple-700 border-purple-200 animate-pulse",
      animate: true
    },
    analyzed: {
      label: "Ready to Format",
      icon: CheckCircle2,
      style: "bg-indigo-50 text-indigo-700 border-indigo-200",
    },
    formatting: {
      label: "Formatting...",
      icon: Loader2,
      style: "bg-amber-50 text-amber-700 border-amber-200 animate-pulse",
      animate: true
    },
    completed: {
      label: "Completed",
      icon: CheckCircle2,
      style: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    error: {
      label: "Error",
      icon: AlertCircle,
      style: "bg-red-50 text-red-700 border-red-200",
    },
  };

  const { label, icon: Icon, style, animate } = config[status] || config.uploaded;

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border",
        style,
        className
      )}
    >
      <Icon className={cn("w-3.5 h-3.5", animate && "animate-spin")} />
      {label}
    </div>
  );
}
