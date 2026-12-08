import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://thabiso37.github.io","https://novaaimarket.co.za","https://www.novaaimarket.co.za"]);
function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string, string> = {"Access-Control-Allow-Headers":"apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Vary":"Origin"};
  if (allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
function jsonResponse(req: Request, status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {status, headers:getCorsHeaders(req)});
}

function getDefaultKey(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed.default === "string" ? parsed.default : null;
  } catch {
    return null;
  }
}

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const secretKey =
  getDefaultKey(Deno.env.get("SUPABASE_SECRET_KEYS")) ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const publishableKey =
  getDefaultKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")) ??
  Deno.env.get("SUPABASE_ANON_KEY");

if (!supabaseUrl || !secretKey || !publishableKey) {
  throw new Error("Required Supabase Edge Function environment configuration is missing");
}

const supabaseAdmin = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (!allowedOrigins.has(req.headers.get("origin") ?? "")) {
      return jsonResponse(req, 403, { error: "Origin not allowed" });
    }
    return new Response("ok", { status: 200, headers: getCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, 405, { error: "Method not allowed" });
  }

  if (!allowedOrigins.has(req.headers.get("origin") ?? "")) {
    return jsonResponse(req, 403, { error: "Origin not allowed" });
  }

  if (req.headers.get("apikey") !== publishableKey) {
    return jsonResponse(req, 401, { error: "Invalid API key" });
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse(req, 400, { error: "Invalid JSON body" });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse(req, 400, { error: "Invalid request body" });
  }

  const body = payload as Record<string, unknown>;
  const eventId = typeof body.event_id === "string" ? body.event_id.trim() : "";
  const campaignCode = typeof body.campaign_code === "string"
    ? body.campaign_code.trim()
    : "";
  const eventType = body.event_type;

  if (eventType !== "share") {
    return jsonResponse(req, 400, { error: "Only share events are accepted by this endpoint" });
  }
  if (!uuidPattern.test(eventId)) {
    return jsonResponse(req, 400, { error: "A valid share event UUID is required" });
  }
  if (!campaignCode || campaignCode.length > 120) {
    return jsonResponse(req, 400, { error: "A valid campaign code is required" });
  }

  const now = new Date().toISOString();
  const { data: campaign, error: campaignError } = await supabaseAdmin
    .from("novaai_ad_campaigns")
    .select("campaign_code")
    .eq("campaign_code", campaignCode)
    .eq("status", "active")
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`ends_at.is.null,ends_at.gt.${now}`)
    .maybeSingle();

  if (campaignError) {
    console.error("Share campaign validation failed:", campaignError.message);
    return jsonResponse(req, 500, { error: "Campaign validation failed" });
  }
  if (!campaign) {
    return jsonResponse(req, 400, { error: "Campaign is not active" });
  }

  const { data: recorded, error: recordError } = await supabaseAdmin.rpc(
    "record_novaai_ad_share_v1",
    {
      p_event_id: eventId,
      p_campaign_code: campaign.campaign_code,
    },
  );

  if (recordError) {
    console.error("Share event recording failed:", recordError.message);
    return jsonResponse(req, 500, { error: "Share event could not be recorded" });
  }

  return jsonResponse(req, 200, {
    ok: true,
    duplicate: recorded === false,
  });
});
