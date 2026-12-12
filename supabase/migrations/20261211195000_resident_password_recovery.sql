BEGIN;

ALTER TABLE public.residents
    ADD COLUMN IF NOT EXISTS recovery_email text,
    ADD COLUMN IF NOT EXISTS recovery_email_verified_at timestamptz;

CREATE TABLE IF NOT EXISTS public.resident_recovery_email_verifications (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
    token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS resident_recovery_email_verifications_expiry_idx
    ON public.resident_recovery_email_verifications(expires_at);

ALTER TABLE public.resident_recovery_email_verifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.resident_recovery_email_verifications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.resident_recovery_email_verifications TO service_role;

CREATE TABLE IF NOT EXISTS public.resident_recovery_rate_limits (
    key_hash text PRIMARY KEY CHECK (key_hash ~ '^[0-9a-f]{64}$'),
    window_started_at timestamptz NOT NULL,
    attempts integer NOT NULL CHECK (attempts > 0),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.resident_recovery_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.resident_recovery_rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
    ON public.resident_recovery_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.consume_resident_recovery_rate_limit(
    p_key_hash text,
    p_max_attempts integer,
    p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_allowed boolean;
BEGIN
    IF p_key_hash IS NULL
       OR p_key_hash !~ '^[0-9a-f]{64}$'
       OR p_max_attempts < 1
       OR p_window_seconds < 1 THEN
        RAISE EXCEPTION 'Invalid recovery rate limit parameters';
    END IF;

    INSERT INTO public.resident_recovery_rate_limits AS current_limit (
        key_hash, window_started_at, attempts
    )
    VALUES (p_key_hash, pg_catalog.now(), 1)
    ON CONFLICT (key_hash) DO UPDATE
    SET window_started_at = CASE
            WHEN current_limit.window_started_at
                + pg_catalog.make_interval(secs => p_window_seconds) <= pg_catalog.now()
            THEN pg_catalog.now()
            ELSE current_limit.window_started_at
        END,
        attempts = CASE
            WHEN current_limit.window_started_at
                + pg_catalog.make_interval(secs => p_window_seconds) <= pg_catalog.now()
            THEN 1
            ELSE current_limit.attempts + 1
        END,
        updated_at = pg_catalog.now()
    RETURNING attempts <= p_max_attempts INTO v_allowed;

    RETURN v_allowed;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_resident_recovery_rate_limit(text, integer, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_resident_recovery_rate_limit(text, integer, integer)
    TO service_role;

COMMIT;
