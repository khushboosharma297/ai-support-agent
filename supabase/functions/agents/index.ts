import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Agent capability definitions
const AGENT_CAPABILITIES = {
  router: {
    name: "Router Agent",
    description: "Analyzes incoming customer queries, classifies intent, and delegates to appropriate sub-agents",
    capabilities: [
      { name: "Intent Classification", description: "Analyzes query to determine customer intent" },
      { name: "Query Routing", description: "Routes queries to specialized agents" },
      { name: "Fallback Handling", description: "Handles unclassified queries gracefully" }
    ],
    tools: []
  },
  support: {
    name: "Support Agent",
    description: "Handles general support inquiries, FAQs, and troubleshooting",
    capabilities: [
      { name: "FAQ Lookup", description: "Searches knowledge base for relevant answers" },
      { name: "Troubleshooting", description: "Provides step-by-step troubleshooting guidance" },
      { name: "Conversation Context", description: "Maintains context across messages" }
    ],
    tools: [
      { name: "query_faq", description: "Search FAQ articles for relevant information" },
      { name: "get_conversation_history", description: "Retrieve previous conversation context" }
    ]
  },
  order: {
    name: "Order Agent",
    description: "Handles order status, tracking, modifications, and cancellations",
    capabilities: [
      { name: "Order Lookup", description: "Fetches complete order details" },
      { name: "Tracking Status", description: "Checks shipping and delivery status" },
      { name: "Order Modification", description: "Handles order changes and cancellations" }
    ],
    tools: [
      { name: "fetch_order_details", description: "Get complete order information by order number" },
      { name: "check_delivery_status", description: "Check shipping and delivery status" },
      { name: "get_order_items", description: "List items in an order" }
    ]
  },
  billing: {
    name: "Billing Agent",
    description: "Handles payment issues, refunds, invoices, and subscription queries",
    capabilities: [
      { name: "Invoice Management", description: "Retrieves and explains invoice details" },
      { name: "Refund Processing", description: "Checks refund status and eligibility" },
      { name: "Payment History", description: "Reviews customer payment records" }
    ],
    tools: [
      { name: "get_invoice_details", description: "Retrieve invoice information" },
      { name: "check_refund_status", description: "Check the status of refund requests" },
      { name: "get_payment_history", description: "View customer payment history" }
    ]
  }
};

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const pathParts = url.pathname.split("/").filter(Boolean);
  
  // Remove 'agents' from path if present (function name)
  const relevantPath = pathParts.filter(p => p !== "agents");
  
  try {
    // GET /agents - List all agents
    if (req.method === "GET" && relevantPath.length === 0) {
      const supabase = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
      );
      
      const { data: agents, error } = await supabase
        .from("agents")
        .select("*")
        .eq("is_active", true)
        .order("type");
      
      if (error) throw error;
      
      // Enrich with capability details
      const enrichedAgents = (agents || []).map(agent => ({
        ...agent,
        details: AGENT_CAPABILITIES[agent.type as keyof typeof AGENT_CAPABILITIES] || null
      }));
      
      return new Response(
        JSON.stringify({ agents: enrichedAgents }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    // GET /agents/:type/capabilities - Get agent capabilities
    if (req.method === "GET" && relevantPath.length >= 1) {
      const agentType = relevantPath[0];
      const isCapabilitiesRequest = relevantPath[1] === "capabilities";
      
      const capabilities = AGENT_CAPABILITIES[agentType as keyof typeof AGENT_CAPABILITIES];
      
      if (!capabilities) {
        return new Response(
          JSON.stringify({ error: "Agent type not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      if (isCapabilitiesRequest) {
        return new Response(
          JSON.stringify({ 
            type: agentType,
            ...capabilities
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      // Just return basic agent info
      return new Response(
        JSON.stringify({ 
          type: agentType,
          name: capabilities.name,
          description: capabilities.description
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    return new Response(
      JSON.stringify({ error: "Not found" }),
      { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
    
  } catch (error) {
    console.error("Agents function error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});