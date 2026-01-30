import { Link } from "wouter";
import { ArrowRight, Check, Zap, Shield, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden">
      {/* Navbar */}
      <header className="fixed top-0 w-full z-50 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
              <FileText className="w-5 h-5" />
            </div>
            <span className="font-display font-bold text-xl tracking-tight">DocFormatter.ai</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/dashboard">
              <Button variant="ghost" className="font-medium hover:text-primary">Log In</Button>
            </Link>
            <Link href="/dashboard">
              <Button className="rounded-full px-6 shadow-lg shadow-primary/20 hover:shadow-primary/30">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary/20 via-background to-background opacity-70" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 text-accent font-medium text-sm mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <Zap className="w-4 h-4" />
            <span>AI-Powered Document Engine</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-display font-bold tracking-tight mb-8 leading-tight animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100">
            Format Documents <br />
            <span className="text-gradient">With Intelligence</span>
          </h1>
          
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
            Transform messy drafts into perfectly formatted professional documents in seconds. No more fighting with margins or styles.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300">
            <Link href="/new">
              <Button size="lg" className="h-14 px-8 rounded-full text-lg shadow-xl shadow-primary/25 hover:shadow-2xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all">
                Format a Document
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="outline" size="lg" className="h-14 px-8 rounded-full text-lg border-2 hover:bg-muted/50">
                View Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 bg-card border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-12">
            {[
              {
                icon: Zap,
                title: "Instant Analysis",
                desc: "Our AI engine analyzes document structure, identifying headers, lists, and citations automatically."
              },
              {
                icon: Shield,
                title: "Perfect Compliance",
                desc: "Apply strict corporate or legal styling guidelines without manual intervention."
              },
              {
                icon: FileText,
                title: "Zero Data Loss",
                desc: "We separate content from formatting, ensuring your original text remains exactly as written."
              }
            ].map((feature, i) => (
              <div key={i} className="group p-8 rounded-3xl bg-background border border-border/50 hover:shadow-xl hover:border-primary/20 transition-all duration-300">
                <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                  <feature.icon className="w-7 h-7 text-primary" />
                </div>
                <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust Section */}
      <section className="py-24 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-primary rounded-[3rem] p-12 md:p-24 text-center text-primary-foreground relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
            
            <h2 className="text-3xl md:text-5xl font-display font-bold mb-8 relative z-10">Ready to professionalize your workflow?</h2>
            <div className="flex flex-col sm:flex-row gap-8 justify-center items-center text-lg font-medium opacity-90 mb-12 relative z-10">
              {["Smart Templates", "Bulk Processing", "Secure Storage"].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <div className="bg-white/20 p-1 rounded-full">
                    <Check className="w-4 h-4" />
                  </div>
                  {item}
                </div>
              ))}
            </div>
            
            <Link href="/new">
              <Button size="lg" variant="secondary" className="h-14 px-10 rounded-full text-primary font-bold shadow-2xl hover:scale-105 transition-transform relative z-10">
                Try It Now
              </Button>
            </Link>
          </div>
        </div>
      </section>
      
      {/* Footer */}
      <footer className="py-12 border-t border-border">
        <div className="max-w-7xl mx-auto px-4 text-center text-muted-foreground">
          <p>© 2024 DocFormatter.ai. Built for professionals.</p>
        </div>
      </footer>
    </div>
  );
}
