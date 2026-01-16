import { useState, useRef, useEffect } from "react";
import { ChatMessage, TypingIndicator } from "./ChatMessage";
import { ChatInput } from "./ChatInput";
import { streamChat, Message } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { MessageCircle, Sparkles } from "lucide-react";

interface ChatWindowProps {
  conversationId?: string;
  initialMessages?: Message[];
  suggestedMessage?: string;
}

export function ChatWindow({ conversationId, initialMessages = [], suggestedMessage }: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [isLoading, setIsLoading] = useState(false);
  const [currentAgent, setCurrentAgent] = useState<string | undefined>();
  const [streamingContent, setStreamingContent] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingContent]);

  const handleSend = async (content: string) => {
    const userMessage: Message = { role: "user", content };
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    setStreamingContent("");
    setCurrentAgent(undefined);

    let assistantContent = "";

    await streamChat({
      messages: [...messages, userMessage],
      conversationId,
      onAgentType: (agent) => {
        setCurrentAgent(agent);
      },
      onDelta: (text) => {
        assistantContent += text;
        setStreamingContent(assistantContent);
      },
      onDone: () => {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: assistantContent, agent_type: currentAgent },
        ]);
        setStreamingContent("");
        setIsLoading(false);
      },
      onError: (error) => {
        toast({
          title: "Error",
          description: error,
          variant: "destructive",
        });
        setIsLoading(false);
        setStreamingContent("");
      },
    });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages Area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin"
      >
        {messages.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div 
              className="w-20 h-20 rounded-2xl flex items-center justify-center mb-6 glow float"
              style={{ background: 'var(--gradient-primary)' }}
            >
              <MessageCircle className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-bold mb-2 gradient-text">Welcome to AI Support</h2>
            <p className="text-muted-foreground max-w-md mb-6">
              Our intelligent agents are ready to help with orders, billing, and general support
            </p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 px-4 py-2 rounded-full">
              <Sparkles className="w-3 h-3 text-primary" />
              Powered by Multi-Agent AI
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <ChatMessage
            key={i}
            role={msg.role as "user" | "assistant"}
            content={msg.content}
            agentType={msg.agent_type}
          />
        ))}

        {isLoading && !streamingContent && <TypingIndicator agentType={currentAgent} />}

        {streamingContent && (
          <ChatMessage
            role="assistant"
            content={streamingContent}
            agentType={currentAgent}
            isStreaming
          />
        )}
      </div>

      {/* Input Area */}
      <div className="border-t border-border/50 bg-card/50 backdrop-blur-sm p-4">
        <ChatInput onSend={handleSend} disabled={isLoading} externalValue={suggestedMessage} />
      </div>
    </div>
  );
}
