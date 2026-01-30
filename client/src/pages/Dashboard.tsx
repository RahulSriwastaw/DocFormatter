import { useDocuments } from "@/hooks/use-documents";
import { Link } from "wouter";
import { Plus, ArrowRight, FileText, Calendar, MoreVertical, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { Navigation, MobileNav } from "@/components/Navigation";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { data: documents, isLoading } = useDocuments();

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const isEmpty = !documents || documents.length === 0;

  return (
    <div className="min-h-screen bg-background md:pl-64 pb-20 md:pb-0">
      <Navigation />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <PageHeader 
          title="Documents" 
          description="Manage and format your document collection."
        >
          <Link href="/new">
            <Button className="rounded-xl shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all">
              <Plus className="w-4 h-4 mr-2" />
              New Document
            </Button>
          </Link>
        </PageHeader>

        {isEmpty ? (
          <EmptyState />
        ) : (
          <div className="grid gap-6">
            {documents.map((doc) => (
              <div 
                key={doc.id}
                className="group relative bg-card border border-border/50 rounded-2xl p-6 transition-all duration-300 hover:shadow-xl hover:shadow-primary/5 hover:border-primary/20 flex flex-col md:flex-row md:items-center gap-6"
              >
                <div className="bg-primary/5 p-4 rounded-xl group-hover:bg-primary/10 transition-colors">
                  <FileText className="w-8 h-8 text-primary" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="text-lg font-bold text-foreground truncate group-hover:text-primary transition-colors">
                      {doc.originalFilename}
                    </h3>
                    <StatusBadge status={doc.status as any} />
                  </div>
                  
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {format(new Date(doc.createdAt || new Date()), "MMM d, yyyy")}
                    </span>
                    <span>•</span>
                    <span>{(doc.fileSize / 1024).toFixed(1)} KB</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 mt-4 md:mt-0">
                  <Link href={`/document/${doc.id}`}>
                    <Button variant="outline" className="rounded-xl hover:bg-primary/5 hover:text-primary hover:border-primary/20">
                      View Details
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="rounded-xl">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="text-destructive focus:text-destructive">
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      
      <MobileNav />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-card rounded-3xl border border-dashed border-border">
      <div className="bg-muted p-6 rounded-full mb-6">
        <FileText className="w-12 h-12 text-muted-foreground" />
      </div>
      <h3 className="text-xl font-bold mb-2">No documents yet</h3>
      <p className="text-muted-foreground max-w-sm mb-8">
        Upload your first document to start analyzing and formatting it with AI power.
      </p>
      <Link href="/new">
        <Button size="lg" className="rounded-xl px-8">
          <Plus className="w-5 h-5 mr-2" />
          Create First Document
        </Button>
      </Link>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-background md:pl-64">
      <Navigation />
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="flex justify-between items-center mb-8">
          <div className="space-y-2">
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-5 w-96" />
          </div>
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
