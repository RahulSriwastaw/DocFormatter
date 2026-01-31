import { Link, useLocation } from "wouter";
import { FileText, Home, Layout, PlusCircle, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

export function Navigation() {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/dashboard", label: "Dashboard", icon: Layout },
    { href: "/batch", label: "Batch Process", icon: Layers },
    { href: "/new", label: "New Document", icon: PlusCircle },
  ];

  return (
    <nav className="fixed left-0 top-0 h-full w-64 bg-card border-r border-border p-6 flex flex-col hidden md:flex">
      <div className="flex items-center gap-3 mb-10 px-2">
        <div className="bg-primary/10 p-2 rounded-lg">
          <FileText className="w-6 h-6 text-primary" />
        </div>
        <h1 className="font-display font-bold text-xl tracking-tight">DocFormatter<span className="text-primary">.ai</span></h1>
      </div>

      <div className="space-y-1">
        {navItems.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer group",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className={cn("w-5 h-5", isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground")} />
                {item.label}
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-auto">
        <div className="bg-accent/10 rounded-2xl p-4 border border-accent/20">
          <h4 className="font-semibold text-accent mb-1">Pro Tip</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Use the legal template for automated citation formatting.
          </p>
        </div>
      </div>
    </nav>
  );
}

export function MobileNav() {
  const [location] = useLocation();

  const navItems = [
    { href: "/", icon: Home },
    { href: "/dashboard", icon: Layout },
    { href: "/new", icon: PlusCircle },
  ];

  return (
    <div className="fixed bottom-0 left-0 w-full bg-card border-t border-border p-2 md:hidden z-50 flex justify-around items-center">
      {navItems.map((item) => {
        const isActive = location === item.href;
        return (
          <Link key={item.href} href={item.href}>
            <div
              className={cn(
                "p-3 rounded-full transition-all duration-200 cursor-pointer",
                isActive
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              <item.icon className="w-6 h-6" />
            </div>
          </Link>
        );
      })}
    </div>
  );
}
