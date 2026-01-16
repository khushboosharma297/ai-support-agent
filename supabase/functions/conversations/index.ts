import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const getSupabaseClient = () => {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );
};

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const pathParts = url.pathname.split("/").filter(Boolean);
  const relevantPath = pathParts.filter(p => p !== "conversations");
  
  const supabase = getSupabaseClient();

  try {
    // GET /conversations - List conversations
    if (req.method === "GET" && relevantPath.length === 0) {
      const sessionId = url.searchParams.get("session_id");
      
      let query = supabase
        .from("conversations")
        .select(`
          id,
          session_id,
          title,
          created_at,
          updated_at
        `)
        .order("updated_at", { ascending: false })
        .limit(50);
      
      if (sessionId) {
        query = query.eq("session_id", sessionId);
      }
      
      const { data, error } = await query;
      
      if (error) throw error;
      
      // Get message counts
      const conversationsWithCounts = await Promise.all(
        (data || []).map(async (conv) => {
          const { count } = await supabase
            .from("messages")
            .select("*", { count: "exact", head: true })
            .eq("conversation_id", conv.id);
          
          return { ...conv, message_count: count || 0 };
        })
      );
      
      return new Response(
        JSON.stringify({ conversations: conversationsWithCounts }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    // GET /conversations/:id - Get conversation with messages
    if (req.method === "GET" && relevantPath.length === 1) {
      const conversationId = relevantPath[0];
      
      // Get conversation
      const { data: conversation, error: convError } = await supabase
        .from("conversations")
        .select("*")
        .eq("id", conversationId)
        .single();
      
      if (convError) {
        if (convError.code === "PGRST116") {
          return new Response(
            JSON.stringify({ error: "Conversation not found" }),
            { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        throw convError;
      }
      
      // Get messages
      const { data: messages, error: msgError } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });
      
      if (msgError) throw msgError;
      
      return new Response(
        JSON.stringify({ 
          conversation,
          messages: messages || []
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    // POST /conversations - Create new conversation
    if (req.method === "POST" && relevantPath.length === 0) {
      const { session_id, title } = await req.json();
      
      if (!session_id) {
        return new Response(
          JSON.stringify({ error: "session_id is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      const { data, error } = await supabase
        .from("conversations")
        .insert({ session_id, title: title || "New Conversation" })
        .select()
        .single();
      
      if (error) throw error;
      
      return new Response(
        JSON.stringify({ conversation: data }),
        { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    // DELETE /conversations/:id - Delete conversation
    if (req.method === "DELETE" && relevantPath.length === 1) {
      const conversationId = relevantPath[0];
      
      const { error } = await supabase
        .from("conversations")
        .delete()
        .eq("id", conversationId);
      
      if (error) throw error;
      
      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    return new Response(
      JSON.stringify({ error: "Not found" }),
      { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
    
  } catch (error) {
    console.error("Conversations function error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});