-- Offline OPD Token & Live Queue Enhancements
-- Extends 20261209_offline_token_queue.sql with mutable queue ordering,
-- manual ETA override tracking, clinic timezone support, and queue audit logs.

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS queue_order integer,
  ADD COLUMN IF NOT EXISTS eta_source text DEFAULT 'auto',
  ADD COLUMN IF NOT EXISTS eta_adjusted_at timestamptz,
  ADD COLUMN IF NOT EXISTS eta_adjusted_by uuid,
  ADD COLUMN IF NOT EXISTS service_timezone text DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS no_show_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'appointments_eta_source_check'
  ) THEN
    ALTER TABLE public.appointments
      ADD CONSTRAINT appointments_eta_source_check
      CHECK (eta_source IS NULL OR eta_source IN ('auto', 'manual'));
  END IF;
END $$;

-- Backfill queue_order from token_number for existing active offline appointments
UPDATE public.appointments
SET queue_order = COALESCE(queue_order, token_number),
    eta_source = COALESCE(eta_source, 'auto')
WHERE mode = 'offline'
  AND token_number IS NOT NULL
  AND queue_order IS NULL
  AND EXISTS (SELECT 1 FROM public.doctors d WHERE d.did = appointments.did);

CREATE INDEX IF NOT EXISTS idx_appointments_active_queue
  ON public.appointments (did, scheduled_date, queue_order, token_number)
  WHERE mode = 'offline' AND status NOT IN ('completed', 'cancelled');

ALTER TABLE public.doctor_queue_state
  ADD COLUMN IF NOT EXISTS clinic_id uuid,
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS paused_at timestamptz;

CREATE TABLE IF NOT EXISTS public.queue_audit_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  did uuid NOT NULL REFERENCES public.doctors(did) ON DELETE CASCADE,
  aid uuid REFERENCES public.appointments(aid) ON DELETE SET NULL,
  actor_uid uuid NOT NULL REFERENCES public.users(uid) ON DELETE CASCADE,
  actor_role text NOT NULL CHECK (actor_role IN ('doctor', 'patient', 'admin', 'system')),
  action text NOT NULL,
  previous_value jsonb,
  new_value jsonb,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_queue_audit_logs_did_created
  ON public.queue_audit_logs (did, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_queue_audit_logs_aid_created
  ON public.queue_audit_logs (aid, created_at DESC);

-- Only assign token_number on INSERT if already confirmed/in_progress;
-- newly requested offline appointments (status = 'scheduled') receive their token
-- atomically when the doctor accepts.
CREATE OR REPLACE FUNCTION public.generate_token_number() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    next_token INTEGER;
BEGIN
    IF NEW.mode IN ('offline', 'in_person')
       AND NEW.token_number IS NULL
       AND NEW.status IN ('confirmed', 'in_progress') THEN
        PERFORM pg_advisory_xact_lock(hashtext('offline_token:' || NEW.did::text || ':' || NEW.scheduled_date::text));
        SELECT COALESCE(MAX(token_number), 0) + 1
        INTO next_token
        FROM public.appointments
        WHERE did = NEW.did
          AND scheduled_date = NEW.scheduled_date
          AND token_number IS NOT NULL;
        NEW.token_number := next_token;
    END IF;
    RETURN NEW;
END;
$$;
