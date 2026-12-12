import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const genericResetMessage = {
    message: "If a resident account with a verified recovery email matches those details, a reset link will be sent."
};

function jsonResponse(
    body: Record<string, unknown>,
    status: number,
    headers: Record<string, string>
): Response {
    return Response.json(body, { status, headers });
}

function normalizeEmail(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const email = value.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
    return email;
}

function createToken(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(value: string): Promise<string> {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function sendEmail(
    apiKey: string,
    from: string,
    to: string,
    subject: string,
    text: string
): Promise<void> {
    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ from, to: [to], subject, text })
    });

    if (!response.ok) {
        console.error("[resident-recovery] Email provider returned status", response.status);
        throw new Error("EMAIL_DELIVERY_FAILED");
    }
}

async function consumeRateLimit(
    adminClient: ReturnType<typeof createClient>,
    key: string,
    maxAttempts: number,
    windowSeconds: number
): Promise<boolean> {
    const keyHash = await sha256(key);
    const { data, error } = await adminClient.rpc("consume_resident_recovery_rate_limit", {
        p_key_hash: keyHash,
        p_max_attempts: maxAttempts,
        p_window_seconds: windowSeconds
    });
    if (error) throw new Error("RATE_LIMIT_CHECK_FAILED");
    return data === true;
}

async function processPasswordResetRequest(
    adminClient: ReturnType<typeof createClient>,
    request: Request,
    payload: Record<string, unknown>,
    resendApiKey: string,
    recoveryEmailFrom: string,
    publicSiteUrl: string
): Promise<void> {
    try {
        const mobile = typeof payload.mobile === "string" ? payload.mobile.trim() : "";
        if (!/^[0-9]{10}$/.test(mobile)) return;

        const mobileAllowed = await consumeRateLimit(
            adminClient,
            `reset-mobile:${mobile}`,
            5,
            3600
        );
        const clientIp = request.headers.get("cf-connecting-ip")
            || request.headers.get("x-real-ip")
            || request.headers.get("x-forwarded-for")?.split(",")[0].trim();
        const ipAllowed = !clientIp || await consumeRateLimit(
            adminClient,
            `reset-ip:${clientIp}`,
            30,
            3600
        );
        if (!mobileAllowed || !ipAllowed) return;

        const { data: resident, error: residentError } = await adminClient
            .from("residents")
            .select("user_id, recovery_email, recovery_email_verified_at")
            .eq("mobile", mobile)
            .eq("role", "resident")
            .maybeSingle();
        if (residentError) throw new Error("RESIDENT_LOOKUP_FAILED");
        if (!resident?.user_id || !resident.recovery_email || !resident.recovery_email_verified_at) return;

        const { data: userResult, error: userError } =
            await adminClient.auth.admin.getUserById(resident.user_id);
        const authEmail = userResult.user?.email;
        if (userError || !authEmail) throw new Error("AUTH_USER_LOOKUP_FAILED");

        const resetUrl = new URL("reset-password.html", publicSiteUrl).toString();
        const { data: linkData, error: linkError } = await adminClient.auth.admin.generateLink({
            type: "recovery",
            email: authEmail,
            options: { redirectTo: resetUrl }
        });
        const actionLink = linkData?.properties?.action_link;
        if (linkError || !actionLink) throw new Error("RECOVERY_LINK_FAILED");

        await sendEmail(
            resendApiKey,
            recoveryEmailFrom,
            resident.recovery_email,
            "PowerWatch password reset",
            `A password reset was requested for your PowerWatch account.\n\nReset your password using this secure link:\n${actionLink}\n\nIf you did not request this, you can ignore this message.`
        );
    } catch {
        console.error("[resident-recovery] Password reset processing failed.");
    }
}

Deno.serve(async (request: Request) => {
    const allowedOrigin = Deno.env.get("POWERWATCH_ALLOWED_ORIGIN");
    const origin = request.headers.get("Origin");
    const corsHeaders = {
        "Access-Control-Allow-Origin": allowedOrigin || "null",
        "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Vary": "Origin"
    };

    if (!allowedOrigin || origin !== allowedOrigin) {
        return jsonResponse({ error: "Origin is not allowed." }, 403, corsHeaders);
    }
    if (request.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }
    if (request.method !== "POST") {
        return jsonResponse({ error: "Method not allowed." }, 405, corsHeaders);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const recoveryEmailFrom = Deno.env.get("RECOVERY_EMAIL_FROM");
    const publicSiteUrl = Deno.env.get("PUBLIC_SITE_URL");
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !resendApiKey || !recoveryEmailFrom || !publicSiteUrl) {
        console.error("[resident-recovery] Required server configuration is missing.");
        return jsonResponse({ error: "Password recovery is temporarily unavailable. Please contact support." }, 503, corsHeaders);
    }

    let payload: Record<string, unknown>;
    try {
        const body: unknown = await request.json();
        if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("INVALID_BODY");
        payload = body as Record<string, unknown>;
    } catch {
        return jsonResponse({ error: "Request body must be valid JSON." }, 400, corsHeaders);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });

    if (payload.action === "request-reset") {
        EdgeRuntime.waitUntil(processPasswordResetRequest(
            adminClient,
            request,
            payload,
            resendApiKey,
            recoveryEmailFrom,
            publicSiteUrl
        ));
        return jsonResponse(genericResetMessage, 202, corsHeaders);
    }

    if (payload.action === "verify-email") {
        const token = typeof payload.token === "string" ? payload.token.trim() : "";
        if (!/^[0-9a-f]{64}$/.test(token)) {
            return jsonResponse({ error: "This verification link is invalid or expired. Request a new one." }, 400, corsHeaders);
        }

        try {
            const tokenHash = await sha256(token);
            const { data: verification, error: consumeError } = await adminClient
                .from("resident_recovery_email_verifications")
                .delete()
                .eq("token_hash", tokenHash)
                .gt("expires_at", new Date().toISOString())
                .select("user_id, email")
                .maybeSingle();
            if (consumeError) throw new Error("TOKEN_CONSUME_FAILED");
            if (!verification) {
                return jsonResponse({ error: "This verification link is invalid or expired. Request a new one." }, 400, corsHeaders);
            }

            const { data: resident, error: updateError } = await adminClient
                .from("residents")
                .update({
                    recovery_email: verification.email,
                    recovery_email_verified_at: new Date().toISOString()
                })
                .eq("user_id", verification.user_id)
                .eq("role", "resident")
                .select("id")
                .maybeSingle();
            if (updateError || !resident) throw new Error("RECOVERY_EMAIL_UPDATE_FAILED");

            return jsonResponse({ message: "Recovery email verified. You can now request a password reset." }, 200, corsHeaders);
        } catch {
            console.error("[resident-recovery] Email verification failed.");
            return jsonResponse({ error: "Unable to verify this email. Request a new link or contact support." }, 500, corsHeaders);
        }
    }

    if (payload.action === "save-email") {
        const authorization = request.headers.get("Authorization");
        if (!authorization?.startsWith("Bearer ")) {
            return jsonResponse({ error: "Sign in again before adding a recovery email." }, 401, corsHeaders);
        }

        const email = normalizeEmail(payload.email);
        const currentPassword = typeof payload.currentPassword === "string" ? payload.currentPassword : "";
        if (!email || !currentPassword) {
            return jsonResponse({ error: "Enter a valid email address and your current password." }, 400, corsHeaders);
        }

        try {
            const authClient = createClient(supabaseUrl, anonKey, {
                global: { headers: { Authorization: authorization } },
                auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
            });
            const { data: userResult, error: authError } = await authClient.auth.getUser();
            const user = userResult.user;
            if (authError || !user?.id || !user.email) {
                return jsonResponse({ error: "Your session has expired. Sign in again and retry." }, 401, corsHeaders);
            }
            if (email === user.email.trim().toLowerCase()) {
                return jsonResponse({ error: "Use an address where you can receive recovery messages." }, 400, corsHeaders);
            }

            const allowed = await consumeRateLimit(adminClient, `save-email:${user.id}`, 5, 3600);
            if (!allowed) {
                return jsonResponse({ error: "Too many verification requests. Please try again later." }, 429, corsHeaders);
            }

            const passwordClient = createClient(supabaseUrl, anonKey, {
                auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
            });
            const { data: passwordResult, error: passwordError } = await passwordClient.auth.signInWithPassword({
                email: user.email,
                password: currentPassword
            });
            if (passwordError || passwordResult.user?.id !== user.id) {
                return jsonResponse({ error: "Current password could not be verified." }, 401, corsHeaders);
            }

            const { data: resident, error: residentError } = await adminClient
                .from("residents")
                .select("user_id")
                .eq("user_id", user.id)
                .eq("role", "resident")
                .maybeSingle();
            if (residentError) throw new Error("RESIDENT_LOOKUP_FAILED");
            if (!resident) {
                return jsonResponse({ error: "A resident profile could not be verified for this account." }, 403, corsHeaders);
            }

            const token = createToken();
            const tokenHash = await sha256(token);
            const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
            const { error: saveError } = await adminClient
                .from("resident_recovery_email_verifications")
                .upsert({
                    user_id: user.id,
                    email,
                    token_hash: tokenHash,
                    expires_at: expiresAt
                });
            if (saveError) throw new Error("VERIFICATION_TOKEN_SAVE_FAILED");

            const verifyUrl = new URL("verify-recovery-email.html", publicSiteUrl);
            verifyUrl.hash = new URLSearchParams({ token }).toString();
            try {
                await sendEmail(
                    resendApiKey,
                    recoveryEmailFrom,
                    email,
                    "Verify your PowerWatch recovery email",
                    `Use this link within 20 minutes to verify this address for PowerWatch password recovery:\n${verifyUrl.toString()}\n\nIf you did not request this, you can ignore this message.`
                );
            } catch {
                await adminClient
                    .from("resident_recovery_email_verifications")
                    .delete()
                    .eq("user_id", user.id);
                return jsonResponse({ error: "The verification email could not be sent. Check the email address or try again later." }, 502, corsHeaders);
            }

            return jsonResponse({ message: "A verification link has been sent. Check your email and open it within 20 minutes." }, 202, corsHeaders);
        } catch {
            console.error("[resident-recovery] Recovery email setup failed.");
            return jsonResponse({ error: "Unable to set up a recovery email right now. Please try again later." }, 500, corsHeaders);
        }
    }

    return jsonResponse({ error: "Unsupported recovery action." }, 400, corsHeaders);
});
