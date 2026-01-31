import { ReactNode } from "react";
import { Navigation, MobileNav } from "@/components/Navigation";

interface AppLayoutProps {
    children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
    return (
        <div className="min-h-screen bg-background md:pl-64 pb-20 md:pb-0">
            <Navigation />

            {children}

            <MobileNav />
        </div>
    );
}
