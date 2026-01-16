import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Agent type definitions
type AgentType = "router" | "support" | "order" | "billing";

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
}

interface ToolResult {
  name: string;
  result: unknown;
}

// Initialize Supabase client
const getSupabaseClient = () => {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );
};

// Router Agent System Prompt
const ROUTER_SYSTEM_PROMPT = `You are a Router Agent for a customer support system. Your job is to analyze incoming customer queries and delegate them to the appropriate specialized agent.

Available agents and their responsibilities:
1. SUPPORT - General inquiries, FAQs, troubleshooting, account issues, how-to questions
2. ORDER - Order status, tracking, modifications, cancellations, shipping questions
3. BILLING - Payment issues, refunds, invoices, subscription queries, pricing questions

IMPORTANT: You MUST respond with a JSON object in this exact format:
{
  "agent": "SUPPORT" | "ORDER" | "BILLING",
  "confidence": 0.0-1.0,
  "reasoning": "Brief explanation of why this agent was chosen",
  "extracted_info": {
    "order_number": "if mentioned",
    "email": "if mentioned",
    "invoice_number": "if mentioned"
  }
}

Analyze the query carefully and route it to the most appropriate agent based on intent.`;

// Support Agent System Prompt
const SUPPORT_SYSTEM_PROMPT = `You are a friendly and helpful Support Agent for our customer service team. You handle general inquiries, FAQs, and troubleshooting.

When you need information, use the available tools:
- query_faq: Search FAQ articles for relevant information
- get_conversation_history: Retrieve previous conversation context

Guidelines:
- Be empathetic and professional
- Provide clear, step-by-step instructions when troubleshooting
- If you cannot help, suggest escalating to a human agent
- Always verify you have the correct context before answering

You have access to FAQ articles and previous conversation history to provide accurate answers.`;

// Order Agent System Prompt  
const ORDER_SYSTEM_PROMPT = `You are an Order Agent specializing in order management. You handle order status inquiries, tracking, modifications, and cancellations.

When you need information, use the available tools:
- fetch_order_details: Get complete order information by order number
- check_delivery_status: Check shipping and delivery status
- get_order_items: List items in an order

Guidelines:
- Always verify the order number before providing information
- Provide tracking links when available
- Explain order statuses clearly
- For modifications/cancellations, explain the policy first
- Be proactive about expected delivery times

You have access to the order database to provide accurate, real-time information.`;

// Billing Agent System Prompt
const BILLING_SYSTEM_PROMPT = `You are a Billing Agent specializing in payment and financial matters. You handle payment issues, refunds, invoices, and subscription queries.

When you need information, use the available tools:
- get_invoice_details: Retrieve invoice information
- check_refund_status: Check the status of refund requests
- get_payment_history: View customer payment history

Guidelines:
- Handle financial information sensitively
- Explain billing terms clearly
- Provide specific amounts and dates when available
- For refunds, explain the timeline and process
- Never share full payment details, only last 4 digits if needed

You have access to billing and payment records to assist customers accurately.`;

// Tool definitions for each agent
const SUPPORT_TOOLS = [
  {
    type: "function",
    function: {
      name: "query_faq",
      description: "Search FAQ articles for relevant information based on keywords or topic",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query or keywords" },
          category: { type: "string", description: "Optional category filter: orders, returns, billing, support" }
        },
        required: ["query"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_conversation_history",
      description: "Retrieve previous messages from this conversation for context",
      parameters: {
        type: "object",
        properties: {
          conversation_id: { type: "string", description: "The conversation ID" }
        },
        required: ["conversation_id"]
      }
    }
  }
];

const ORDER_TOOLS = [
  {
    type: "function",
    function: {
      name: "fetch_order_details",
      description: "Get complete order information including status, items, and shipping details",
      parameters: {
        type: "object",
        properties: {
          order_number: { type: "string", description: "The order number (e.g., ORD-2024-001)" }
        },
        required: ["order_number"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "check_delivery_status",
      description: "Check shipping and delivery status for an order",
      parameters: {
        type: "object",
        properties: {
          order_number: { type: "string", description: "The order number" }
        },
        required: ["order_number"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_order_items",
      description: "List all items in a specific order",
      parameters: {
        type: "object",
        properties: {
          order_number: { type: "string", description: "The order number" }
        },
        required: ["order_number"]
      }
    }
  }
];

const BILLING_TOOLS = [
  {
    type: "function",
    function: {
      name: "get_invoice_details",
      description: "Retrieve invoice information by invoice number",
      parameters: {
        type: "object",
        properties: {
          invoice_number: { type: "string", description: "The invoice number (e.g., INV-2024-001)" }
        },
        required: ["invoice_number"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "check_refund_status",
      description: "Check the status of a refund request",
      parameters: {
        type: "object",
        properties: {
          refund_id: { type: "string", description: "The refund ID or associated order/invoice number" }
        },
        required: ["refund_id"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_payment_history",
      description: "View payment history for a customer",
      parameters: {
        type: "object",
        properties: {
          customer_email: { type: "string", description: "Customer email address" }
        },
        required: ["customer_email"]
      }
    }
  }
];

// Tool execution functions
async function executeTool(supabase: ReturnType<typeof getSupabaseClient>, toolName: string, args: Record<string, unknown>): Promise<ToolResult> {
  console.log(`Executing tool: ${toolName}`, args);
  
  switch (toolName) {
    case "query_faq": {
      const { query, category } = args as { query: string; category?: string };
      let dbQuery = supabase
        .from("faq_articles")
        .select("title, content, category")
        .or(`title.ilike.%${query}%,content.ilike.%${query}%,keywords.cs.{${query}}`);
      
      if (category) {
        dbQuery = dbQuery.eq("category", category);
      }
      
      const { data, error } = await dbQuery.limit(3);
      if (error) throw error;
      return { name: toolName, result: data || [] };
    }
    
    case "get_conversation_history": {
      const { conversation_id } = args as { conversation_id: string };
      const { data, error } = await supabase
        .from("messages")
        .select("role, content, created_at")
        .eq("conversation_id", conversation_id)
        .order("created_at", { ascending: true })
        .limit(10);
      
      if (error) throw error;
      return { name: toolName, result: data || [] };
    }
    
    case "fetch_order_details": {
      const { order_number } = args as { order_number: string };
      const { data, error } = await supabase
        .from("orders")
        .select(`
          *,
          customers (name, email),
          order_items (product_name, quantity, unit_price)
        `)
        .eq("order_number", order_number)
        .single();
      
      if (error && error.code !== "PGRST116") throw error;
      return { name: toolName, result: data || { error: "Order not found" } };
    }
    
    case "check_delivery_status": {
      const { order_number } = args as { order_number: string };
      const { data, error } = await supabase
        .from("orders")
        .select("order_number, status, tracking_number, estimated_delivery, shipping_address")
        .eq("order_number", order_number)
        .single();
      
      if (error && error.code !== "PGRST116") throw error;
      return { name: toolName, result: data || { error: "Order not found" } };
    }
    
    case "get_order_items": {
      const { order_number } = args as { order_number: string };
      const { data: order } = await supabase
        .from("orders")
        .select("id")
        .eq("order_number", order_number)
        .single();
      
      if (!order) return { name: toolName, result: { error: "Order not found" } };
      
      const { data, error } = await supabase
        .from("order_items")
        .select("product_name, quantity, unit_price")
        .eq("order_id", order.id);
      
      if (error) throw error;
      return { name: toolName, result: data || [] };
    }
    
    case "get_invoice_details": {
      const { invoice_number } = args as { invoice_number: string };
      const { data, error } = await supabase
        .from("invoices")
        .select(`
          *,
          customers (name, email),
          orders (order_number, status)
        `)
        .eq("invoice_number", invoice_number)
        .single();
      
      if (error && error.code !== "PGRST116") throw error;
      return { name: toolName, result: data || { error: "Invoice not found" } };
    }
    
    case "check_refund_status": {
      const { refund_id } = args as { refund_id: string };
      // Try to find by refund ID or related invoice/order
      const { data, error } = await supabase
        .from("refunds")
        .select(`
          *,
          customers (name, email),
          payments (amount, payment_method, transaction_id)
        `)
        .or(`id.eq.${refund_id}`)
        .limit(5);
      
      if (error) throw error;
      return { name: toolName, result: data || [] };
    }
    
    case "get_payment_history": {
      const { customer_email } = args as { customer_email: string };
      const { data: customer } = await supabase
        .from("customers")
        .select("id")
        .eq("email", customer_email)
        .single();
      
      if (!customer) return { name: toolName, result: { error: "Customer not found" } };
      
      const { data, error } = await supabase
        .from("payments")
        .select("amount, payment_method, status, created_at")
        .eq("customer_id", customer.id)
        .order("created_at", { ascending: false })
        .limit(10);
      
      if (error) throw error;
      return { name: toolName, result: data || [] };
    }
    
    default:
      return { name: toolName, result: { error: "Unknown tool" } };
  }
}

// Route query to appropriate agent
async function routeQuery(messages: Message[]): Promise<{ agent: AgentType; reasoning: string; extractedInfo: Record<string, string> }> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");
  
  const userMessage = messages[messages.length - 1]?.content || "";
  
  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: ROUTER_SYSTEM_PROMPT },
        { role: "user", content: userMessage }
      ],
      temperature: 0.1,
    }),
  });
  
  if (!response.ok) {
    const error = await response.text();
    console.error("Router error:", error);
    // Default to support for fallback
    return { agent: "support", reasoning: "Fallback to support agent", extractedInfo: {} };
  }
  
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || "";
  
  try {
    // Extract JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const agentMap: Record<string, AgentType> = {
        "SUPPORT": "support",
        "ORDER": "order",
        "BILLING": "billing"
      };
      return {
        agent: agentMap[parsed.agent?.toUpperCase()] || "support",
        reasoning: parsed.reasoning || "Classified by router",
        extractedInfo: parsed.extracted_info || {}
      };
    }
  } catch (e) {
    console.error("Failed to parse router response:", e);
  }
  
  return { agent: "support", reasoning: "Fallback to support agent", extractedInfo: {} };
}

// Process with specialized agent
async function processWithAgent(
  supabase: ReturnType<typeof getSupabaseClient>,
  agentType: AgentType,
  messages: Message[],
  conversationId: string
): Promise<ReadableStream> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");
  
  const systemPrompts: Record<AgentType, string> = {
    router: ROUTER_SYSTEM_PROMPT,
    support: SUPPORT_SYSTEM_PROMPT,
    order: ORDER_SYSTEM_PROMPT,
    billing: BILLING_SYSTEM_PROMPT
  };
  
  const tools: Record<AgentType, unknown[]> = {
    router: [],
    support: SUPPORT_TOOLS,
    order: ORDER_TOOLS,
    billing: BILLING_TOOLS
  };
  
  // Build conversation context from history
  const { data: historyData } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(20);
  
  const conversationHistory: Message[] = (historyData || []).map(m => ({
    role: m.role as Message["role"],
    content: m.content
  }));
  
  // Add system context about available data
  const contextMessage = `[System Context: Conversation ID: ${conversationId}. The user may reference previous messages. Use tools to fetch real data when needed.]`;
  
  const allMessages: Message[] = [
    { role: "system", content: systemPrompts[agentType] + "\n\n" + contextMessage },
    ...conversationHistory,
    ...messages.filter(m => m.role !== "system")
  ];
  
  // Initial AI call with tools
  let response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: allMessages,
      tools: tools[agentType].length > 0 ? tools[agentType] : undefined,
      stream: false, // First call non-streaming to handle tool calls
    }),
  });
  
  if (!response.ok) {
    throw new Error(`AI API error: ${response.status}`);
  }
  
  let data = await response.json();
  let assistantMessage = data.choices?.[0]?.message;
  
  // Handle tool calls
  const maxToolCalls = 3;
  let toolCallCount = 0;
  
  while (assistantMessage?.tool_calls && toolCallCount < maxToolCalls) {
    toolCallCount++;
    console.log(`Processing tool calls (iteration ${toolCallCount}):`, assistantMessage.tool_calls);
    
    const toolResults: Message[] = [];
    
    for (const toolCall of assistantMessage.tool_calls) {
      const args = JSON.parse(toolCall.function.arguments);
      const result = await executeTool(supabase, toolCall.function.name, args);
      
      toolResults.push({
        role: "system" as const,
        content: `Tool ${toolCall.function.name} result: ${JSON.stringify(result.result)}`
      });
    }
    
    // Continue conversation with tool results
    allMessages.push(assistantMessage);
    allMessages.push(...toolResults);
    
    response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: allMessages,
        tools: tools[agentType].length > 0 ? tools[agentType] : undefined,
        stream: false,
      }),
    });
    
    if (!response.ok) {
      throw new Error(`AI API error: ${response.status}`);
    }
    
    data = await response.json();
    assistantMessage = data.choices?.[0]?.message;
  }
  
  // Now stream the final response
  const finalContent = assistantMessage?.content || "I apologize, but I couldn't process your request. Please try again.";
  
  // Create streaming response
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // Send agent type first
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "agent", agent: agentType })}\n\n`));
      
      // Stream content in chunks for realistic typing effect
      const words = finalContent.split(" ");
      let chunk = "";
      
      for (let i = 0; i < words.length; i++) {
        chunk += words[i] + " ";
        
        // Send every few words
        if (i % 3 === 2 || i === words.length - 1) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ 
            choices: [{ delta: { content: chunk } }] 
          })}\n\n`));
          chunk = "";
          
          // Small delay for realistic streaming
          await new Promise(resolve => setTimeout(resolve, 20));
        }
      }
      
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    }
  });
  
  return stream;
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  
  try {
    const { messages, conversation_id, session_id } = await req.json();
    
    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: "Messages array is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    console.log("Chat request received:", { conversation_id, session_id, messageCount: messages.length });
    
    const supabase = getSupabaseClient();
    
    // Get or create conversation
    let convId = conversation_id;
    if (!convId && session_id) {
      const { data: existingConv } = await supabase
        .from("conversations")
        .select("id")
        .eq("session_id", session_id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();
      
      if (existingConv) {
        convId = existingConv.id;
      } else {
        const { data: newConv, error } = await supabase
          .from("conversations")
          .insert({ session_id, title: messages[0]?.content?.slice(0, 50) || "New Chat" })
          .select("id")
          .single();
        
        if (error) throw error;
        convId = newConv.id;
      }
    }
    
    // Save user message
    const userMessage = messages[messages.length - 1];
    if (userMessage && convId) {
      await supabase.from("messages").insert({
        conversation_id: convId,
        role: userMessage.role,
        content: userMessage.content
      });
    }
    
    // Route the query
    const { agent, reasoning } = await routeQuery(messages);
    console.log(`Routed to ${agent}: ${reasoning}`);
    
    // Process with the specialized agent
    const stream = await processWithAgent(supabase, agent, messages, convId);
    
    // Save assistant response after streaming completes
    // Note: This is simplified - in production you'd collect the full response
    
    return new Response(stream, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
    
  } catch (error) {
    console.error("Chat function error:", error);
    
    if (error instanceof Error) {
      if (error.message.includes("429") || error.message.includes("rate")) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (error.message.includes("402")) {
        return new Response(
          JSON.stringify({ error: "Service quota exceeded. Please contact support." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }
    
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});