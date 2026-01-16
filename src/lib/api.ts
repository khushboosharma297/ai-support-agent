// API client for the multi-agent support system

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export interface Message {
  id?: string;
  role: "user" | "assistant" | "system";
  content: string;
  agent_type?: string;
  created_at?: string;
}

export interface Conversation {
  id: string;
  session_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count?: number;
}

export interface Agent {
  id: string;
  type: string;
  name: string;
  description: string;
  capabilities: string[];
  is_active: boolean;
}

// Generate or get session ID
export function getSessionId(): string {
  let sessionId = localStorage.getItem("support_session_id");
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem("support_session_id", sessionId);
  }
  return sessionId;
}

// Stream chat message
export async function streamChat({
  messages,
  conversationId,
  onDelta,
  onAgentType,
  onDone,
  onError,
}: {
  messages: Message[];
  conversationId?: string;
  onDelta: (text: string) => void;
  onAgentType: (agent: string) => void;
  onDone: () => void;
  onError: (error: string) => void;
}) {
  const sessionId = getSessionId();

  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
      body: JSON.stringify({
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        conversation_id: conversationId,
        session_id: sessionId,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      onError(error.error || "Failed to send message");
      return;
    }

    if (!response.body) {
      onError("No response body");
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      let newlineIndex: number;
      while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
        let line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);

        if (line.endsWith("\r")) line = line.slice(0, -1);
        if (line.startsWith(":") || line.trim() === "") continue;
        if (!line.startsWith("data: ")) continue;

        const jsonStr = line.slice(6).trim();
        if (jsonStr === "[DONE]") {
          onDone();
          return;
        }

        try {
          const parsed = JSON.parse(jsonStr);
          
          // Check for agent type message
          if (parsed.type === "agent" && parsed.agent) {
            onAgentType(parsed.agent);
            continue;
          }

          const content = parsed.choices?.[0]?.delta?.content;
          if (content) onDelta(content);
        } catch {
          // Incomplete JSON, continue
        }
      }
    }

    onDone();
  } catch (error) {
    onError(error instanceof Error ? error.message : "Network error");
  }
}

// Fetch conversations
export async function fetchConversations(): Promise<Conversation[]> {
  const sessionId = getSessionId();
  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/conversations?session_id=${sessionId}`,
    {
      headers: { Authorization: `Bearer ${SUPABASE_KEY}` },
    }
  );

  if (!response.ok) throw new Error("Failed to fetch conversations");
  const data = await response.json();
  return data.conversations || [];
}

// Fetch single conversation with messages
export async function fetchConversation(id: string): Promise<{ conversation: Conversation; messages: Message[] }> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/conversations/${id}`, {
    headers: { Authorization: `Bearer ${SUPABASE_KEY}` },
  });

  if (!response.ok) throw new Error("Failed to fetch conversation");
  return response.json();
}

// Delete conversation
export async function deleteConversation(id: string): Promise<void> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/conversations/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${SUPABASE_KEY}` },
  });

  if (!response.ok) throw new Error("Failed to delete conversation");
}

// Fetch agents
export async function fetchAgents(): Promise<Agent[]> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/agents`, {
    headers: { Authorization: `Bearer ${SUPABASE_KEY}` },
  });

  if (!response.ok) throw new Error("Failed to fetch agents");
  const data = await response.json();
  return data.agents || [];
}

// Health check
export async function healthCheck(): Promise<{ status: string }> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/health`, {
    headers: { Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  return response.json();
}