import { useState } from "react";
import { MessageSquare, Bot, Package, CreditCard, HeadphonesIcon, Plus, Sparkles, Zap } from "lucide-react";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const suggestedQueries = [
  { icon: Package, text: "Where is my order ORD-2024-001?", agent: "order" },
  { icon: CreditCard, text: "I need a refund for my recent purchase", agent: "billing" },
  { icon: HeadphonesIcon, text: "How do I return an item?", agent: "support" },
];

export default function Index() {
  const [key, setKey] = useState(0);
  const [suggestedMessage, setSuggestedMessage] = useState("");

  const handleNewChat = () => {
    setKey((k) => k + 1);
    setSuggestedMessage("");
  };

  const handleSuggestedQuery = (text: string) => {
    setSuggestedMessage(text);
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Background Mesh Gradient */}
      <div 
        className="fixed inset-0 pointer-events-none opacity-60"
        style={{ background: 'var(--gradient-mesh)' }}
      />
      
      {/* Floating Orbs */}
      <div className="fixed top-20 right-20 w-72 h-72 rounded-full bg-primary/10 blur-3xl pointer-events-none float" />
      <div className="fixed bottom-20 left-20 w-96 h-96 rounded-full bg-accent/20 blur-3xl pointer-events-none float" style={{ animationDelay: '-3s' }} />
      
      {/* Header */}
      <header className="relative border-b bg-card/60 backdrop-blur-xl sticky top-0 z-50">
        <div className="container flex items-center justify-between h-16 px-4">
          <div className="flex items-center gap-3 animate-in">
            <div className="relative w-11 h-11 rounded-xl flex items-center justify-center glow" style={{ background: 'var(--gradient-primary)' }}>
              <Bot className="w-5 h-5 text-white" />
              <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-green-400 border-2 border-card animate-pulse" />
            </div>
            <div>
              <h1 className="font-bold text-lg flex items-center gap-2">
                AI Support Center
                <Sparkles className="w-4 h-4 text-primary" />
              </h1>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Zap className="w-3 h-3" />
                Multi-Agent System
              </p>
            </div>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleNewChat}
            className="animate-in gap-2 hover:bg-primary hover:text-primary-foreground transition-all duration-300"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </Button>
        </div>
      </header>

      <div className="container px-4 py-6 relative">
        <div className="grid lg:grid-cols-4 gap-6 h-[calc(100vh-8rem)]">
          {/* Sidebar - Agent Info */}
          <aside className="hidden lg:block space-y-4">
            <Card className="p-5 glass-card interactive-card animate-in">
              <h2 className="font-semibold mb-4 flex items-center gap-2 text-sm uppercase tracking-wide text-muted-foreground">
                <MessageSquare className="w-4 h-4" />
                Available Agents
              </h2>
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors animate-in-delay-1">
                  <div className="w-10 h-10 rounded-xl agent-badge-support flex items-center justify-center shrink-0">
                    <HeadphonesIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Support Agent</p>
                    <p className="text-xs text-muted-foreground">FAQs & troubleshooting</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors animate-in-delay-2">
                  <div className="w-10 h-10 rounded-xl agent-badge-order flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Order Agent</p>
                    <p className="text-xs text-muted-foreground">Tracking & modifications</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors animate-in-delay-3">
                  <div className="w-10 h-10 rounded-xl agent-badge-billing flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Billing Agent</p>
                    <p className="text-xs text-muted-foreground">Payments & refunds</p>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-5 glass-card interactive-card animate-in" style={{ animationDelay: '0.15s' }}>
              <h2 className="font-semibold mb-4 text-sm uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Try These
              </h2>
              <div className="space-y-2">
                {suggestedQueries.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => handleSuggestedQuery(q.text)}
                    className="w-full text-left p-3 rounded-xl text-sm suggested-query border border-transparent hover:border-primary/20"
                    style={{ animationDelay: `${0.2 + i * 0.1}s` }}
                  >
                    <q.icon className="w-4 h-4 inline mr-2 text-primary" />
                    <span className="text-foreground/80">{q.text}</span>
                  </button>
                ))}
              </div>
            </Card>
          </aside>

          {/* Main Chat Area */}
          <main className="lg:col-span-3 animate-in" style={{ animationDelay: '0.1s' }}>
            <Card className="h-full overflow-hidden glass-card border-border/30">
              <ChatWindow key={key} suggestedMessage={suggestedMessage} />
            </Card>
          </main>
        </div>
      </div>
    </div>
  );
}
