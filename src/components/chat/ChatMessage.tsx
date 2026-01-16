import { Bot, User, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  agentType?: string;
  isStreaming?: boolean;
}

const agentLabels: Record<string, string> = {
  router: "Router",
  support: "Support",
  order: "Orders",
  billing: "Billing",
};

const agentColors: Record<string, string> = {
  router: "agent-badge-router",
  support: "agent-badge-support",
  order: "agent-badge-order",
  billing: "agent-badge-billing",
};

export function ChatMessage({ role, content, agentType, isStreaming }: ChatMessageProps) {
  const isUser = role === "user";

  return (
    <div
      className={cn(
        "flex gap-3",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
      style={{ animation: 'animate-in 0.4s ease-out forwards' }}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center shadow-md transition-transform hover:scale-105",
          isUser 
            ? "" 
            : "bg-card border border-border"
        )}
        style={isUser ? { background: 'var(--gradient-primary)' } : {}}
      >
        {isUser ? (
          <User className="w-4 h-4 text-white" />
        ) : (
          <Bot className="w-4 h-4 text-muted-foreground" />
        )}
      </div>

      {/* Message Content */}
      <div className={cn("flex flex-col gap-1.5 max-w-[85%]", isUser ? "items-end" : "items-start")}>
        {/* Agent Badge */}
        {!isUser && agentType && (
          <span
            className={cn(
              "text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-sm",
              agentColors[agentType] || "bg-muted text-muted-foreground"
            )}
          >
            <Sparkles className="w-3 h-3" />
            {agentLabels[agentType] || agentType} Agent
          </span>
        )}

        {/* Bubble */}
        <div
          className={cn(
            "message-bubble relative",
            isUser ? "message-bubble-user" : "message-bubble-assistant"
          )}
        >
          <p className="text-sm whitespace-pre-wrap leading-relaxed">
            {content}
            {isStreaming && (
              <span className="inline-block w-2 h-5 ml-1 bg-current rounded-sm animate-pulse" />
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export function TypingIndicator({ agentType }: { agentType?: string }) {
  return (
    <div className="flex gap-3" style={{ animation: 'animate-in 0.4s ease-out forwards' }}>
      <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-card border border-border flex items-center justify-center shadow-md">
        <Bot className="w-4 h-4 text-muted-foreground animate-pulse" />
      </div>
      <div className="flex flex-col gap-1.5 items-start">
        {agentType && (
          <span
            className={cn(
              "text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-sm",
              agentColors[agentType] || "bg-muted text-muted-foreground"
            )}
          >
            <Sparkles className="w-3 h-3 animate-pulse" />
            {agentLabels[agentType] || agentType} Agent
          </span>
        )}
        <div className="message-bubble message-bubble-assistant">
          <div className="flex gap-1.5 py-1 px-1 text-primary">
            <span className="typing-dot" />
            <span className="typing-dot" />
            <span className="typing-dot" />
          </div>
        </div>
      </div>
    </div>
  );
}
