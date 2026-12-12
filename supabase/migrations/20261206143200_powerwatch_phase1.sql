BEGIN;

CREATE SCHEMA IF NOT EXISTS powerwatch_private;
REVOKE ALL ON SCHEMA powerwatch_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA powerwatch_private TO authenticated;

CREATE TABLE IF NOT EXISTS powerwatch_private.schema_migrations (
    version text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE powerwatch_private.schema_migrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON powerwatch_private.schema_migrations FROM PUBLIC, anon, authenticated;

SELECT pg_advisory_xact_lock(810403211, 1);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM powerwatch_private.schema_migrations
        WHERE version = '20261206143200_powerwatch_phase1'
    ) THEN
        RAISE EXCEPTION 'PowerWatch migration 20261206143200_powerwatch_phase1 has already been applied';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_policies
        WHERE schemaname = 'public'
          AND tablename IN (
              'admin_users', 'bills', 'feedback', 'maintenance_requests',
              'notifications', 'outage_history', 'outage_reports',
              'research_papers', 'residents', 'survey_summary'
          )
          AND policyname NOT IN (
              'Admins can view their own record',
              'Residents can submit their own maintenance requests',
              'Residents can submit their own outage reports',
              'Allow public read research papers',
              'Residents can insert their own profile',
              'Residents can view their own profile',
              'Allow public read survey summary'
          )
    ) THEN
        RAISE EXCEPTION 'Unexpected public RLS policy found; re-run the read-only preflight before continuing';
    END IF;
END
$$;

-- Extend existing tables only; preserve existing rows and relationships.
ALTER TABLE public.outage_reports
    ADD COLUMN IF NOT EXISTS lineman text,
    ADD COLUMN IF NOT EXISTS lineman_phone text,
    ADD COLUMN IF NOT EXISTS eta text,
    ADD COLUMN IF NOT EXISTS latest_update text,
    ADD COLUMN IF NOT EXISTS photo_path text;

ALTER TABLE public.maintenance_requests
    ADD COLUMN IF NOT EXISTS ticket_id text,
    ADD COLUMN IF NOT EXISTS urgency text,
    ADD COLUMN IF NOT EXISTS photo_path text,
    ADD COLUMN IF NOT EXISTS assigned_crew text,
    ADD COLUMN IF NOT EXISTS crew_phone text,
    ADD COLUMN IF NOT EXISTS status_note text,
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.bills
    ADD COLUMN IF NOT EXISTS bill_number text,
    ADD COLUMN IF NOT EXISTS billing_period text,
    ADD COLUMN IF NOT EXISTS units_consumed numeric(10, 2),
    ADD COLUMN IF NOT EXISTS bill_date date,
    ADD COLUMN IF NOT EXISTS paid_at timestamptz,
    ADD COLUMN IF NOT EXISTS payment_mode text,
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.notifications
    ADD COLUMN IF NOT EXISTS icon text NOT NULL DEFAULT '🔔';

ALTER TABLE public.feedback
    ADD COLUMN IF NOT EXISTS outage_report_id bigint,
    ADD COLUMN IF NOT EXISTS category text;

-- Generate missing identifiers without replacing any existing ticket numbers.
UPDATE public.maintenance_requests
SET ticket_id = 'MNT-' || to_char(created_at, 'YYYY') || '-' || lpad(id::text, 4, '0')
WHERE ticket_id IS NULL;

UPDATE public.bills
SET bill_number = 'BL-' || to_char(created_at, 'YYYY-MM') || '-' || lpad(id::text, 4, '0')
WHERE bill_number IS NULL;

ALTER TABLE public.outage_reports
    ALTER COLUMN ticket_id SET NOT NULL;
ALTER TABLE public.maintenance_requests
    ALTER COLUMN ticket_id SET NOT NULL;
ALTER TABLE public.bills
    ALTER COLUMN bill_number SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.maintenance_requests'::regclass
          AND conname = 'maintenance_requests_status_allowed_check'
    ) THEN
        ALTER TABLE public.maintenance_requests
            ADD CONSTRAINT maintenance_requests_status_allowed_check
            CHECK (status IN ('Pending', 'Submitted', 'In Progress', 'Resolved')) NOT VALID;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.bills
        WHERE payment_status IS NOT NULL
          AND payment_status NOT IN ('Unpaid', 'Paid')
    ) THEN
        RAISE EXCEPTION 'Unexpected existing bills.payment_status value; review data before adding the status constraint';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.bills'::regclass
          AND conname = 'bills_payment_status_allowed_check'
    ) THEN
        ALTER TABLE public.bills
            ADD CONSTRAINT bills_payment_status_allowed_check
            CHECK (payment_status IN ('Unpaid', 'Paid')) NOT VALID;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.feedback'::regclass
          AND conname = 'feedback_outage_report_id_fkey'
    ) THEN
        ALTER TABLE public.feedback
            ADD CONSTRAINT feedback_outage_report_id_fkey
            FOREIGN KEY (outage_report_id) REFERENCES public.outage_reports(id)
            ON DELETE SET NULL NOT VALID;
    END IF;
END
$$;

ALTER TABLE public.maintenance_requests
    VALIDATE CONSTRAINT maintenance_requests_status_allowed_check;
ALTER TABLE public.bills
    VALIDATE CONSTRAINT bills_payment_status_allowed_check;

CREATE UNIQUE INDEX IF NOT EXISTS maintenance_requests_ticket_id_key
    ON public.maintenance_requests(ticket_id);
CREATE UNIQUE INDEX IF NOT EXISTS bills_bill_number_key
    ON public.bills(bill_number);
CREATE UNIQUE INDEX IF NOT EXISTS feedback_outage_report_id_key
    ON public.feedback(outage_report_id)
    WHERE outage_report_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS outage_reports_resident_created_idx
    ON public.outage_reports(resident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS maintenance_requests_resident_created_idx
    ON public.maintenance_requests(resident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS bills_resident_created_idx
    ON public.bills(resident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS feedback_resident_created_idx
    ON public.feedback(resident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_resident_created_idx
    ON public.notifications(resident_id, created_at DESC);

CREATE TABLE public.support_requests (
    id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    ticket_id text NOT NULL UNIQUE,
    user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    resident_id bigint REFERENCES public.residents(id) ON DELETE SET NULL,
    resident_name text NOT NULL,
    resident_mobile varchar NOT NULL,
    category text NOT NULL CHECK (
        category IN ('Login Problem', 'Complaint Status', 'Electricity Bill', 'Power Saving', 'Other')
    ),
    message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 1200),
    status text NOT NULL DEFAULT 'Submitted'
        CHECK (status IN ('Submitted', 'In Progress', 'Resolved', 'Closed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.map_zones (
    id text PRIMARY KEY,
    name text NOT NULL,
    area text NOT NULL,
    feeder text NOT NULL,
    status text NOT NULL DEFAULT 'Normal'
        CHECK (status IN ('Normal', 'Outage', 'Maintenance', 'Restored')),
    affected_houses integer NOT NULL DEFAULT 0 CHECK (affected_houses >= 0),
    voltage text,
    est_restoration text,
    lineman text,
    coordinate_x numeric(5, 2) CHECK (coordinate_x BETWEEN 0 AND 100),
    coordinate_y numeric(5, 2) CHECK (coordinate_y BETWEEN 0 AND 100),
    details text,
    updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.recent_activity (
    id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    event_key text NOT NULL UNIQUE,
    source_table text NOT NULL,
    source_id text NOT NULL,
    activity_type text NOT NULL,
    target_id text,
    title text NOT NULL,
    description text,
    status text,
    actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    resident_id bigint REFERENCES public.residents(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX support_requests_user_created_idx
    ON public.support_requests(user_id, created_at DESC);
CREATE INDEX support_requests_resident_created_idx
    ON public.support_requests(resident_id, created_at DESC);
CREATE INDEX support_requests_status_created_idx
    ON public.support_requests(status, created_at DESC);
CREATE INDEX recent_activity_created_idx
    ON public.recent_activity(created_at DESC);
CREATE INDEX recent_activity_target_idx
    ON public.recent_activity(target_id);
CREATE INDEX map_zones_area_idx
    ON public.map_zones(area);

CREATE SEQUENCE powerwatch_private.outage_ticket_id_seq;
CREATE SEQUENCE powerwatch_private.maintenance_ticket_id_seq;

DO $$
DECLARE
    v_max bigint;
BEGIN
    SELECT COALESCE(MAX((regexp_match(ticket_id, '^PW-[0-9]{4}-([0-9]+)$'))[1]::bigint), 0)
    INTO v_max
    FROM public.outage_reports
    WHERE ticket_id LIKE 'PW-' || to_char(current_date, 'YYYY') || '-%';

    IF v_max = 0 THEN
        PERFORM setval('powerwatch_private.outage_ticket_id_seq', 1, false);
    ELSE
        PERFORM setval('powerwatch_private.outage_ticket_id_seq', v_max, true);
    END IF;

    SELECT COALESCE(MAX((regexp_match(ticket_id, '^MNT-[0-9]{4}-([0-9]+)$'))[1]::bigint), 0)
    INTO v_max
    FROM public.maintenance_requests
    WHERE ticket_id LIKE 'MNT-' || to_char(current_date, 'YYYY') || '-%';

    IF v_max = 0 THEN
        PERFORM setval('powerwatch_private.maintenance_ticket_id_seq', 1, false);
    ELSE
        PERFORM setval('powerwatch_private.maintenance_ticket_id_seq', v_max, true);
    END IF;
END
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.admin_users AS au
        WHERE au.user_id = auth.uid()
          AND au.is_active IS TRUE
    );
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.current_resident_id()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT r.id
    FROM public.residents AS r
    WHERE r.user_id = auth.uid()
      AND r.role = 'resident'
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.claim_resident_profile()
RETURNS public.residents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user auth.users%ROWTYPE;
    v_profile public.residents%ROWTYPE;
    v_mobile text;
    v_name text;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication is required to create a resident profile';
    END IF;

    SELECT * INTO v_user
    FROM auth.users
    WHERE id = auth.uid();

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Authenticated user was not found';
    END IF;

    SELECT * INTO v_profile
    FROM public.residents
    WHERE user_id = v_user.id;

    IF FOUND THEN
        RETURN v_profile;
    END IF;

    v_mobile := v_user.raw_user_meta_data ->> 'mobile';
    v_name := NULLIF(trim(v_user.raw_user_meta_data ->> 'name'), '');

    IF v_mobile !~ '^[0-9]{10}$' OR v_name IS NULL THEN
        RAISE EXCEPTION 'Resident registration metadata is incomplete';
    END IF;

    SELECT * INTO v_profile
    FROM public.residents
    WHERE mobile = v_mobile
    FOR UPDATE;

    IF FOUND THEN
        IF v_profile.user_id IS NOT NULL OR v_profile.role <> 'resident' THEN
            RAISE EXCEPTION 'This resident profile is already linked to an account';
        END IF;

        UPDATE public.residents
        SET user_id = v_user.id,
            name = v_name,
            email = v_user.email,
            role = 'resident'
        WHERE id = v_profile.id
        RETURNING * INTO v_profile;

        RETURN v_profile;
    END IF;

    INSERT INTO public.residents (
        user_id, name, mobile, email, role, consumer_id, address, locality,
        meter_no, load, registered_date, status
    )
    VALUES (
        v_user.id,
        v_name,
        v_mobile,
        v_user.email,
        'resident',
        COALESCE(
            NULLIF(v_user.raw_user_meta_data ->> 'consumer_id', ''),
            'PW-RES-' || upper(substr(replace(v_user.id::text, '-', ''), 1, 8))
        ),
        NULLIF(v_user.raw_user_meta_data ->> 'address', ''),
        NULLIF(v_user.raw_user_meta_data ->> 'locality', ''),
        NULLIF(v_user.raw_user_meta_data ->> 'meter_no', ''),
        COALESCE(NULLIF(v_user.raw_user_meta_data ->> 'load', ''), '3.00 kW'),
        current_date,
        'Active'
    )
    RETURNING * INTO v_profile;

    RETURN v_profile;
END;
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.assign_outage_ticket()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    NEW.ticket_id := 'PW-' || to_char(current_date, 'YYYY') || '-' ||
        lpad(nextval('powerwatch_private.outage_ticket_id_seq')::text, 4, '0');

    IF NOT powerwatch_private.is_active_admin() THEN
        NEW.status := 'Submitted';
        NEW.lineman := NULL;
        NEW.lineman_phone := NULL;
        NEW.eta := NULL;
        NEW.latest_update := NULL;
        NEW.updated_at := now();
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.assign_maintenance_ticket()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    NEW.ticket_id := 'MNT-' || to_char(current_date, 'YYYY') || '-' ||
        lpad(nextval('powerwatch_private.maintenance_ticket_id_seq')::text, 4, '0');

    IF NOT powerwatch_private.is_active_admin() THEN
        NEW.status := 'Pending';
        NEW.assigned_crew := NULL;
        NEW.crew_phone := NULL;
        NEW.status_note := NULL;
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.assign_support_ticket()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    NEW.ticket_id := 'PW-SUP-' || to_char(current_date, 'YYYYMMDD') || '-' ||
        lpad(NEW.id::text, 6, '0');
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.assign_bill_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.bill_number IS NULL OR NEW.bill_number = '' THEN
        NEW.bill_number := 'BL-' || to_char(COALESCE(NEW.created_at, now()), 'YYYY-MM') ||
            '-' || lpad(NEW.id::text, 4, '0');
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.write_recent_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_type text;
    v_target_id text;
    v_title text;
    v_description text;
    v_resident_id bigint;
    v_event text;
BEGIN
    v_type := CASE TG_TABLE_NAME
        WHEN 'outage_reports' THEN 'complaint'
        WHEN 'maintenance_requests' THEN 'maintenance'
        WHEN 'bills' THEN 'bill'
        ELSE 'support'
    END;

    IF TG_TABLE_NAME = 'outage_reports' THEN
        v_target_id := NEW.ticket_id;
        v_resident_id := NEW.resident_id;
        v_event := CASE WHEN TG_OP = 'INSERT' THEN 'created' ELSE 'status' END;
        v_title := CASE WHEN TG_OP = 'INSERT'
            THEN 'Outage complaint ' || NEW.ticket_id || ' submitted'
            ELSE 'Complaint ' || NEW.ticket_id || ' status updated to ' || NEW.status END;
        v_description := COALESCE(NULLIF(NEW.latest_update, ''), NEW.description);
    ELSIF TG_TABLE_NAME = 'maintenance_requests' THEN
        v_target_id := NEW.ticket_id;
        v_resident_id := NEW.resident_id;
        v_event := CASE WHEN TG_OP = 'INSERT' THEN 'created' ELSE 'status' END;
        v_title := CASE WHEN TG_OP = 'INSERT'
            THEN 'Maintenance request ' || NEW.ticket_id || ' submitted'
            ELSE 'Maintenance request ' || NEW.ticket_id || ' status updated to ' || NEW.status END;
        v_description := COALESCE(NULLIF(NEW.status_note, ''), NEW.description);
    ELSIF TG_TABLE_NAME = 'bills' THEN
        v_target_id := NEW.bill_number;
        v_resident_id := NEW.resident_id;
        v_event := 'payment_status';
        v_title := 'Bill ' || NEW.bill_number || ' status updated to ' || NEW.payment_status;
        v_description := 'Payment status was manually updated by an administrator; no payment provider is connected.';
    ELSE
        v_target_id := NEW.ticket_id;
        v_resident_id := NEW.resident_id;
        v_event := 'status';
        v_title := 'Support request ' || NEW.ticket_id || ' status updated to ' || NEW.status;
        v_description := NEW.category;
    END IF;

    INSERT INTO public.recent_activity (
        event_key, source_table, source_id, activity_type, target_id,
        title, description, status, actor_user_id, resident_id
    )
    VALUES (
        TG_TABLE_NAME || ':' || NEW.id::text || ':' || v_event || ':' ||
            txid_current()::text || ':' || gen_random_uuid()::text,
        TG_TABLE_NAME,
        NEW.id::text,
        v_type,
        v_target_id,
        v_title,
        v_description,
        CASE WHEN TG_TABLE_NAME = 'bills' THEN NEW.payment_status ELSE NEW.status END,
        auth.uid(),
        v_resident_id
    )
    ON CONFLICT (event_key) DO NOTHING;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.notify_ticket_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_title text;
    v_message text;
    v_icon text;
BEGIN
    IF NEW.resident_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'outage_reports' THEN
        v_title := 'Ticket ' || NEW.ticket_id || ' status: ' || NEW.status;
        v_message := COALESCE(NULLIF(NEW.latest_update, ''), 'Your outage report status was updated.');
        v_icon := '⚡';
    ELSE
        v_title := 'Maintenance request ' || NEW.ticket_id || ' status: ' || NEW.status;
        v_message := COALESCE(NULLIF(NEW.status_note, ''), 'Your maintenance request status was updated.');
        v_icon := '🛠️';
    END IF;

    INSERT INTO public.notifications (resident_id, title, message, icon, is_read)
    VALUES (NEW.resident_id, v_title, v_message, v_icon, false);

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION powerwatch_private.guard_notification_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NOT powerwatch_private.is_active_admin() AND (
        NEW.resident_id IS DISTINCT FROM OLD.resident_id OR
        NEW.title IS DISTINCT FROM OLD.title OR
        NEW.message IS DISTINCT FROM OLD.message OR
        NEW.icon IS DISTINCT FROM OLD.icon OR
        NEW.created_at IS DISTINCT FROM OLD.created_at
    ) THEN
        RAISE EXCEPTION 'Residents may only mark their own notifications as read';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER outage_reports_assign_ticket
BEFORE INSERT ON public.outage_reports
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.assign_outage_ticket();

CREATE TRIGGER maintenance_requests_assign_ticket
BEFORE INSERT ON public.maintenance_requests
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.assign_maintenance_ticket();

CREATE TRIGGER support_requests_assign_ticket
BEFORE INSERT ON public.support_requests
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.assign_support_ticket();

CREATE TRIGGER bills_assign_number
BEFORE INSERT ON public.bills
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.assign_bill_number();

CREATE TRIGGER bills_touch_updated_at
BEFORE UPDATE ON public.bills
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.touch_updated_at();

CREATE TRIGGER maintenance_requests_touch_updated_at
BEFORE UPDATE ON public.maintenance_requests
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.touch_updated_at();

CREATE TRIGGER support_requests_touch_updated_at
BEFORE UPDATE ON public.support_requests
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.touch_updated_at();

CREATE TRIGGER map_zones_touch_updated_at
BEFORE UPDATE ON public.map_zones
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.touch_updated_at();

CREATE TRIGGER notifications_guard_update
BEFORE UPDATE ON public.notifications
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.guard_notification_update();

CREATE TRIGGER outage_reports_log_insert
AFTER INSERT ON public.outage_reports
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.write_recent_activity();

CREATE TRIGGER outage_reports_log_status
AFTER UPDATE OF status ON public.outage_reports
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION powerwatch_private.write_recent_activity();

CREATE TRIGGER maintenance_requests_log_insert
AFTER INSERT ON public.maintenance_requests
FOR EACH ROW EXECUTE FUNCTION powerwatch_private.write_recent_activity();

CREATE TRIGGER maintenance_requests_log_status
AFTER UPDATE OF status ON public.maintenance_requests
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION powerwatch_private.write_recent_activity();

CREATE TRIGGER bills_log_payment_status
AFTER UPDATE OF payment_status ON public.bills
FOR EACH ROW
WHEN (OLD.payment_status IS DISTINCT FROM NEW.payment_status)
EXECUTE FUNCTION powerwatch_private.write_recent_activity();

CREATE TRIGGER support_requests_log_status
AFTER UPDATE OF status ON public.support_requests
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION powerwatch_private.write_recent_activity();

CREATE TRIGGER outage_reports_notify_status
AFTER UPDATE OF status ON public.outage_reports
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION powerwatch_private.notify_ticket_status();

CREATE TRIGGER maintenance_requests_notify_status
AFTER UPDATE OF status ON public.maintenance_requests
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION powerwatch_private.notify_ticket_status();

-- Replace every preflighted policy. Unknown policies abort before this point.
DROP POLICY IF EXISTS "Admins can view their own record" ON public.admin_users;
DROP POLICY IF EXISTS "Residents can submit their own maintenance requests" ON public.maintenance_requests;
DROP POLICY IF EXISTS "Residents can submit their own outage reports" ON public.outage_reports;
DROP POLICY IF EXISTS "Allow public read research papers" ON public.research_papers;
DROP POLICY IF EXISTS "Residents can insert their own profile" ON public.residents;
DROP POLICY IF EXISTS "Residents can view their own profile" ON public.residents;
DROP POLICY IF EXISTS "Allow public read survey summary" ON public.survey_summary;

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outage_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.residents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_summary ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recent_activity ENABLE ROW LEVEL SECURITY;

-- Remove inherited broad table grants (including TRUNCATE/TRIGGER/REFERENCES).
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
    REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.research_papers, public.survey_summary TO anon, authenticated;

GRANT SELECT ON public.admin_users, public.residents, public.outage_reports,
    public.maintenance_requests, public.bills, public.feedback,
    public.notifications, public.outage_history, public.support_requests,
    public.map_zones, public.recent_activity TO authenticated;

GRANT INSERT (resident_id, locality, address, description, cause, priority, photo_path)
    ON public.outage_reports TO authenticated;
GRANT INSERT (resident_id, locality, request_type, description, urgency, photo_path)
    ON public.maintenance_requests TO authenticated;
GRANT INSERT (resident_id, outage_report_id, rating, category, comments)
    ON public.feedback TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.residents, public.bills,
    public.outage_history, public.support_requests, public.map_zones TO authenticated;
GRANT UPDATE, DELETE ON public.outage_reports, public.maintenance_requests,
    public.feedback TO authenticated;
GRANT INSERT ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

REVOKE ALL ON FUNCTION powerwatch_private.is_active_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION powerwatch_private.current_resident_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION powerwatch_private.is_active_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION powerwatch_private.current_resident_id() TO authenticated;
REVOKE ALL ON FUNCTION powerwatch_private.assign_outage_ticket() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION powerwatch_private.assign_maintenance_ticket() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION powerwatch_private.assign_support_ticket() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION powerwatch_private.assign_bill_number() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION powerwatch_private.touch_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION powerwatch_private.write_recent_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION powerwatch_private.notify_ticket_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION powerwatch_private.guard_notification_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_resident_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_resident_profile() TO authenticated;

CREATE POLICY admin_users_read_own_active
ON public.admin_users FOR SELECT TO authenticated
USING (user_id = auth.uid() AND is_active IS TRUE);

CREATE POLICY residents_read_own
ON public.residents FOR SELECT TO authenticated
USING (user_id = auth.uid() AND role = 'resident');
CREATE POLICY residents_admin_all
ON public.residents FOR ALL TO authenticated
USING (powerwatch_private.is_active_admin())
WITH CHECK (powerwatch_private.is_active_admin());

CREATE POLICY outage_reports_read_own
ON public.outage_reports FOR SELECT TO authenticated
USING (resident_id = powerwatch_private.current_resident_id());
CREATE POLICY outage_reports_insert_own
ON public.outage_reports FOR INSERT TO authenticated
WITH CHECK (
    resident_id = powerwatch_private.current_resident_id()
    AND status = 'Submitted'
    AND (
        photo_path IS NULL
        OR split_part(photo_path, '/', 1) = auth.uid()::text
    )
);
CREATE POLICY outage_reports_admin_all
ON public.outage_reports FOR ALL TO authenticated
USING (powerwatch_private.is_active_admin())
WITH CHECK (powerwatch_private.is_active_admin());

CREATE POLICY maintenance_requests_read_own
ON public.maintenance_requests FOR SELECT TO authenticated
USING (resident_id = powerwatch_private.current_resident_id());
CREATE POLICY maintenance_requests_insert_own
ON public.maintenance_requests FOR INSERT TO authenticated
WITH CHECK (
    resident_id = powerwatch_private.current_resident_id()
    AND status IN ('Pending', 'Submitted')
    AND (
        photo_path IS NULL
        OR split_part(photo_path, '/', 1) = auth.uid()::text
    )
);
CREATE POLICY maintenance_requests_admin_all
ON public.maintenance_requests FOR ALL TO authenticated
USING (powerwatch_private.is_active_admin())
WITH CHECK (powerwatch_private.is_active_admin());

CREATE POLICY bills_read_own
ON public.bills FOR SELECT TO authenticated
USING (resident_id = powerwatch_private.current_resident_id());
CREATE POLICY bills_admin_all
ON public.bills FOR ALL TO authenticated
USING (powerwatch_private.is_active_admin())
WITH CHECK (powerwatch_private.is_active_admin());

CREATE POLICY feedback_read_own
ON public.feedback FOR SELECT TO authenticated
USING (resident_id = powerwatch_private.current_resident_id());
CREATE POLICY feedback_insert_resolved_own
ON public.feedback FOR INSERT TO authenticated
WITH CHECK (
    resident_id = powerwatch_private.current_resident_id()
    AND EXISTS (
        SELECT 1
        FROM public.outage_reports AS report
        WHERE report.id = outage_report_id
          AND report.resident_id = powerwatch_private.current_resident_id()
          AND report.status = 'Resolved'
    )
);
CREATE POLICY feedback_admin_all
ON public.feedback FOR ALL TO authenticated
USING (powerwatch_private.is_active_admin())
WITH CHECK (powerwatch_private.is_active_admin());

CREATE POLICY notifications_read_own
ON public.notifications FOR SELECT TO authenticated
USING (resident_id = powerwatch_private.current_resident_id());
CREATE POLICY notifications_update_own_read_state
ON public.notifications FOR UPDATE TO authenticated
USING (resident_id = powerwatch_private.current_resident_id())
WITH CHECK (resident_id = powerwatch_private.current_resident_id());
CREATE POLICY notifications_admin_all
ON public.notifications FOR ALL TO authenticated
USING (powerwatch_private.is_active_admin())
WITH CHECK (powerwatch_private.is_active_admin());

CREATE POLICY outage_history_admin_all
ON public.outage_history FOR ALL TO authenticated
USING (powerwatch_private.is_active_admin())
WITH CHECK (powerwatch_private.is_active_admin());

CREATE POLICY research_papers_public_read
ON public.research_papers FOR SELECT TO anon, authenticated
USING (true);
CREATE POLICY survey_summary_public_read
ON public.survey_summary FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY support_requests_read_own
ON public.support_requests FOR SELECT TO authenticated
USING (user_id = auth.uid() OR resident_id = powerwatch_private.current_resident_id());
CREATE POLICY support_requests_admin_all
ON public.support_requests FOR ALL TO authenticated
USING (powerwatch_private.is_active_admin())
WITH CHECK (powerwatch_private.is_active_admin());

CREATE POLICY map_zones_read_authenticated
ON public.map_zones FOR SELECT TO authenticated
USING (true);
CREATE POLICY map_zones_admin_all
ON public.map_zones FOR ALL TO authenticated
USING (powerwatch_private.is_active_admin())
WITH CHECK (powerwatch_private.is_active_admin());

CREATE POLICY recent_activity_admin_read
ON public.recent_activity FOR SELECT TO authenticated
USING (powerwatch_private.is_active_admin());

-- Keep the attachment bucket private; existing Storage RLS is enabled.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'powerwatch-attachments',
    'powerwatch-attachments',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM storage.buckets
        WHERE id = 'powerwatch-attachments'
          AND public IS FALSE
          AND file_size_limit = 5242880
    ) THEN
        RAISE EXCEPTION 'The PowerWatch attachment bucket must be private and limited to 5 MB';
    END IF;
END
$$;

CREATE POLICY powerwatch_attachments_read_own_or_admin
ON storage.objects FOR SELECT TO authenticated
USING (
    bucket_id = 'powerwatch-attachments'
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR powerwatch_private.is_active_admin()
    )
);
CREATE POLICY powerwatch_attachments_insert_own_or_admin
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    bucket_id = 'powerwatch-attachments'
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR powerwatch_private.is_active_admin()
    )
);
CREATE POLICY powerwatch_attachments_delete_own_or_admin
ON storage.objects FOR DELETE TO authenticated
USING (
    bucket_id = 'powerwatch-attachments'
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR powerwatch_private.is_active_admin()
    )
);

DO $$
DECLARE
    v_table text;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_publication
        WHERE pubname = 'supabase_realtime'
    ) THEN
        RAISE EXCEPTION 'supabase_realtime publication is missing';
    END IF;

    FOREACH v_table IN ARRAY ARRAY[
        'outage_reports', 'maintenance_requests', 'bills', 'feedback',
        'notifications', 'support_requests', 'map_zones', 'recent_activity'
    ]
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_catalog.pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = v_table
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
        END IF;
    END LOOP;
END
$$;

INSERT INTO powerwatch_private.schema_migrations(version)
VALUES ('20261206143200_powerwatch_phase1');

COMMIT;
