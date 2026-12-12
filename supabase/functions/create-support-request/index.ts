import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const categories = new Set([
    "Login Problem",
    "Complaint Status",
    "Electricity Bill",
    "Power Saving",
    "Other"
]);

Deno.serve(async (request: Request) => {
    const origin = request.headers.get("Origin");
    const allowedOrigin = Deno.env.get("POWERWATCH_ALLOWED_ORIGIN");
    const corsHeaders = {
        "Access-Control-Allow-Origin": allowedOrigin || "null",
        "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Vary": "Origin"
    };

    if (!allowedOrigin || origin !== allowedOrigin) {
        return Response.json({ error: "Origin is not allowed." }, { status: 403 });
    }

    if (request.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }
    if (request.method !== "POST") {
        return Response.json({ error: "Method not allowed." }, { status: 405, headers: corsHeaders });
    }

    const authorization = request.headers.get("Authorization");
    if (!authorization || !authorization.startsWith("Bearer ")) {
        return Response.json({ error: "Resident sign-in is required." }, { status: 401, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
        console.error("[create-support-request] Required server configuration is missing.");
        return Response.json({ error: "Support service is not configured." }, { status: 503, headers: corsHeaders });
    }

    let payload: Record<string, unknown>;
    try {
        payload = await request.json();
    } catch {
        return Response.json({ error: "Request body must be valid JSON." }, { status: 400, headers: corsHeaders });
    }

    const category = typeof payload.category === "string" ? payload.category : "";
    const message = typeof payload.message === "string" ? payload.message.trim() : "";
    if (!categories.has(category) || message.length < 1 || message.length > 1200) {
        return Response.json({ error: "Select a valid category and enter a message of up to 1200 characters." }, {
            status: 400,
            headers: corsHeaders
        });
    }

    try {
        const authClient = createClient(supabaseUrl, anonKey, {
            global: { headers: { Authorization: authorization } },
            auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
        });
        const { data: userData, error: authError } = await authClient.auth.getUser();
        if (authError || !userData.user) {
            return Response.json({ error: "Resident sign-in is invalid or expired." }, {
                status: 401,
                headers: corsHeaders
            });
        }

        const adminClient = createClient(supabaseUrl, serviceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
        });
        const { data: resident, error: residentError } = await adminClient
            .from("residents")
            .select("id, name, mobile")
            .eq("user_id", userData.user.id)
            .eq("role", "resident")
            .maybeSingle();
        if (residentError) throw residentError;
        if (!resident) {
            return Response.json({ error: "No resident profile is linked to this account." }, {
                status: 403,
                headers: corsHeaders
            });
        }

        const { data: inserted, error: insertError } = await adminClient
            .from("support_requests")
            .insert({
                user_id: userData.user.id,
                resident_id: resident.id,
                resident_name: resident.name,
                resident_mobile: resident.mobile,
                category,
                message
            })
            .select("ticket_id")
            .single();
        if (insertError) throw insertError;

        return Response.json({ ticket_id: inserted.ticket_id }, { status: 201, headers: corsHeaders });
    } catch (error) {
        console.error("[create-support-request] Submission failed:", error);
        return Response.json({ error: "Unable to submit support request." }, { status: 500, headers: corsHeaders });
    }
});
