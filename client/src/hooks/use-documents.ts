import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type DocumentInput, type FormatOptionsInput } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export function useDocuments() {
  return useQuery({
    queryKey: [api.documents.list.path],
    queryFn: async () => {
      const res = await fetch(api.documents.list.path);
      if (!res.ok) throw new Error("Failed to fetch documents");
      return api.documents.list.responses[200].parse(await res.json());
    },
    // Poll every 5 seconds if there are processing documents
    refetchInterval: (query) => {
      const data = query?.state?.data;
      if (!data || !Array.isArray(data)) return false;
      const processing = data.some((d: any) =>
        ["uploaded", "analyzing", "formatting"].includes(d.status)
      );
      return processing ? 5000 : false;
    }
  });
}

export function useDocument(id: number) {
  return useQuery({
    queryKey: [api.documents.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.documents.get.path, { id });
      const res = await fetch(url);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch document");
      return api.documents.get.responses[200].parse(await res.json());
    },
    refetchInterval: (query) => {
      const data = query?.state?.data as any;
      if (!data) return false;
      // Poll if actively processing
      return ["uploaded", "analyzing", "formatting"].includes(data.status) ? 2000 : false;
    }
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: DocumentInput) => {
      // Validate input against schema
      const validated = api.documents.create.input.parse(data);

      const res = await fetch(api.documents.create.path, {
        method: api.documents.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
      });

      if (!res.ok) {
        if (res.status === 400) {
          const error = await res.json();
          throw new Error(error.message || "Validation failed");
        }
        throw new Error("Failed to create document");
      }
      return api.documents.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.documents.list.path] });
      toast({
        title: "Document Uploaded",
        description: "Your document has been uploaded and is ready for analysis.",
      });
    },
    onError: (error) => {
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });
}

export function useAnalyzeDocument() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.documents.analyze.path, { id });
      const res = await fetch(url, {
        method: api.documents.analyze.method,
      });

      if (!res.ok) throw new Error("Failed to start analysis");
      return api.documents.analyze.responses[200].parse(await res.json());
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: [api.documents.get.path, id] });
      queryClient.invalidateQueries({ queryKey: [api.documents.list.path] });
      toast({
        title: "Analysis Started",
        description: "AI is now analyzing the document structure...",
      });
    },
    onError: (error) => {
      toast({
        title: "Analysis Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });
}

export function useFormatDocument() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, options }: { id: number, options: FormatOptionsInput }) => {
      const validated = api.documents.format.input.parse(options);
      const url = buildUrl(api.documents.format.path, { id });

      const res = await fetch(url, {
        method: api.documents.format.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
      });

      if (!res.ok) throw new Error("Failed to start formatting");
      return api.documents.format.responses[200].parse(await res.json());
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [api.documents.get.path, id] });
      queryClient.invalidateQueries({ queryKey: [api.documents.list.path] });
      toast({
        title: "Formatting Started",
        description: "Applying styles to your document...",
      });
    },
    onError: (error) => {
      toast({
        title: "Formatting Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.documents.delete.path, { id });
      const res = await fetch(url, {
        method: api.documents.delete.method,
      });

      if (!res.ok) throw new Error("Failed to delete document");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.documents.list.path] });
      toast({
        title: "Document Deleted",
        description: "The document has been permanently deleted.",
      });
    },
    onError: (error) => {
      toast({
        title: "Delete Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });
}
