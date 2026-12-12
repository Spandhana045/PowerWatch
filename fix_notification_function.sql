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
