import { useState, useEffect, KeyboardEvent, useRef } from "react";
import { Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
  externalValue?: string;
}

export function ChatInput({ onSend, disabled, placeholder = "Type your message...", externalValue }: ChatInputProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (externalValue) {
      setInput(externalValue);
      textareaRef.current?.focus();
    }
  }, [externalValue]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (trimmed && !disabled) {
      onSend(trimmed);
      setInput("");
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex gap-3 items-end">
      <div className="relative flex-1">
        <Textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="min-h-[56px] max-h-32 resize-none pr-4 rounded-xl bg-background border-border/50 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 transition-all"
          rows={1}
        />
        {!input && (
          <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1 text-xs text-muted-foreground pointer-events-none">
            <Sparkles className="w-3 h-3" />
            AI-powered
          </div>
        )}
      </div>
      <Button
        onClick={handleSend}
        disabled={disabled || !input.trim()}
        size="icon"
        className="h-14 w-14 shrink-0 rounded-xl glow transition-all duration-300 hover:scale-105"
        style={{ background: 'var(--gradient-primary)' }}
      >
        <Send className="h-5 w-5" />
      </Button>
    </div>
  );
}
