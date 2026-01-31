import { useMutation, useQuery } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export function useBatchProcess() {
    const { toast } = useToast();

    return useMutation({
        mutationFn: async ({ documentIds, options }: { documentIds: number[], options: any }) => {
            const res = await fetch(api.batch.process.path, {
                method: api.batch.process.method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ documentIds, options }),
            });

            if (!res.ok) throw new Error("Failed to start batch process");
            return api.batch.process.responses[200].parse(await res.json());
        },
        onError: (error) => {
            toast({
                title: "Batch Failed",
                description: error.message,
                variant: "destructive",
            });
        }
    });
}

export function useBatchStatus(jobId: string | null) {
    return useQuery({
        queryKey: [api.batch.status.path, jobId],
        queryFn: async () => {
            if (!jobId) return null;
            const url = buildUrl(api.batch.status.path, { jobId });
            const res = await fetch(url);
            if (!res.ok) throw new Error("Failed to fetch batch status");
            return api.batch.status.responses[200].parse(await res.json());
        },
        enabled: !!jobId,
        refetchInterval: (query) => {
            const data = query.state.data;
            if (!data) return false;
            return ["pending", "processing"].includes(data.status) ? 1000 : false;
        }
    });
}

export function useBatchDownload(jobId: string | null) {
    return useQuery({
        queryKey: [api.batch.download.path, jobId],
        queryFn: async () => {
            if (!jobId) return null;
            const url = buildUrl(api.batch.download.path, { jobId });
            const res = await fetch(url);
            if (!res.ok) throw new Error("Failed to get download URL");
            return api.batch.download.responses[200].parse(await res.json());
        },
        enabled: !!jobId,
    });
}
