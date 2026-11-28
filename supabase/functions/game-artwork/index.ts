import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const apiKey = Deno.env.get("STEAMGRIDDB_API_KEY");
    if (!apiKey) throw new Error("Falta configurar STEAMGRIDDB_API_KEY en los secretos de Supabase.");
    const body = await req.json();
    const gameName = String(body?.gameName ?? "").trim();
    if (!gameName) return new Response(JSON.stringify({ covers: [], heroes: [] }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const headers = { Authorization: `Bearer ${apiKey}`, Accept: "application/json" };
    const searchResponse = await fetch(`https://www.steamgriddb.com/api/v2/search/autocomplete/${encodeURIComponent(gameName)}`, { headers });
    if (!searchResponse.ok) throw new Error(`SteamGridDB respondió ${searchResponse.status}.`);
    const searchData = await searchResponse.json();
    const match = Array.isArray(searchData?.data) ? searchData.data[0] : null;
    if (!match?.id) return new Response(JSON.stringify({ covers: [], heroes: [] }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const [gridResponse, heroResponse] = await Promise.all([
      fetch(`https://www.steamgriddb.com/api/v2/grids/game/${match.id}?types=static&dimensions=600x900`, { headers }),
      fetch(`https://www.steamgriddb.com/api/v2/heroes/game/${match.id}?types=static`, { headers }),
    ]);
    const [gridData, heroData] = await Promise.all([
      gridResponse.ok ? gridResponse.json() : Promise.resolve({ data: [] }),
      heroResponse.ok ? heroResponse.json() : Promise.resolve({ data: [] }),
    ]);
    const covers = (gridData?.data ?? []).map((x: { url?: string }) => x.url).filter(Boolean).slice(0, 12);
    const heroes = (heroData?.data ?? []).map((x: { url?: string }) => x.url).filter(Boolean).slice(0, 12);
    return new Response(JSON.stringify({ game: match.name, covers, heroes }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error", covers: [], heroes: [] }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
