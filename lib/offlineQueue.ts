/**
 * Offline OPD Token Allocation, Queue Ordering, ETA Calculation & Audit Helpers.
 *
 * All functions accepting `tx` are designed to run inside `sql.begin(...)` so
 * token issuance, queue reordering, ETA updates, and audit logging are atomic.
 */

export function formatTokenNumber(token: number | null | undefined): string {
  if (token == null || !Number.isFinite(Number(token))) return '---';
  return String(Number(token)).padStart(3, '0');
}

export function getServiceDateInTimezone(timezone = 'Asia/Kolkata', now = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(now); // YYYY-MM-DD
  } catch {
    // Fallback to IST (+05:30)
    return new Date(now.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }
}

export async function recordQueueAudit(
  tx: any,
  entry: {
    did: string;
    aid?: string | null;
    actorUid: string;
    actorRole: 'doctor' | 'patient' | 'admin' | 'system';
    action: string;
    previousValue?: Record<string, unknown> | null;
    newValue?: Record<string, unknown> | null;
    metadata?: Record<string, unknown> | null;
  },
) {
  await tx`
    INSERT INTO public.queue_audit_logs (
      did, aid, actor_uid, actor_role, action, previous_value, new_value, metadata
    )
    VALUES (
      ${entry.did},
      ${entry.aid ?? null},
      ${entry.actorUid},
      ${entry.actorRole},
      ${entry.action},
      ${entry.previousValue ? JSON.stringify(entry.previousValue) : null}::jsonb,
      ${entry.newValue ? JSON.stringify(entry.newValue) : null}::jsonb,
      ${entry.metadata ? JSON.stringify(entry.metadata) : null}::jsonb
    )
  `;
}

export interface RecomputedPatientChange {
  aid: string;
  uid: string;
  tokenNumber: number;
  oldPosition: number | null;
  newPosition: number;
  oldEta: string | null;
  newEta: string;
}

/**
 * Recomputes `queue_position`, `queue_order` (contiguous 1..N), and automatic ETAs
 * for all active (`waiting` / `called`) offline appointments of a doctor on a given date.
 *
 * Manual ETA overrides (`eta_source = 'manual'`) are preserved and never silently overwritten.
 */
export async function recomputeQueuePositionsAndEtasInTx(
  tx: any,
  did: string,
  queueDate: string,
  avgMinsInput?: number,
): Promise<RecomputedPatientChange[]> {
  const [qState] = await tx`
    SELECT avg_consult_minutes, is_paused
    FROM public.doctor_queue_state
    WHERE did = ${did} AND queue_date = ${queueDate}::date
    LIMIT 1
  `;
  const avgMins = Math.max(5, Math.min(60, Number(avgMinsInput ?? qState?.avg_consult_minutes ?? 15)));

  // Check if a patient is currently in consultation so we can anchor wait time cleanly
  const [inConsult] = await tx`
    SELECT start_time
    FROM public.appointments
    WHERE did = ${did}
      AND scheduled_date = ${queueDate}::date
      AND mode = 'offline'
      AND status NOT IN ('completed', 'cancelled')
      AND COALESCE(queue_status, 'waiting') = 'in_consultation'
    ORDER BY start_time DESC NULLS LAST
    LIMIT 1
  `;

  let baseMs = Date.now();
  if (inConsult?.start_time) {
    const elapsedMins = Math.max(0, (Date.now() - new Date(inConsult.start_time).getTime()) / 60_000);
    const remainingMins = Math.max(2, avgMins - elapsedMins);
    baseMs = Date.now() + remainingMins * 60_000;
  }

  const waitingRows = await tx`
    SELECT
      a.aid,
      a.token_number,
      a.queue_position,
      a.estimated_start_at,
      COALESCE(a.eta_source, 'auto') AS eta_source,
      p.uid
    FROM public.appointments a
    JOIN public.patients p ON p.pid = a.pid
    WHERE a.did = ${did}
      AND a.scheduled_date = ${queueDate}::date
      AND a.mode = 'offline'
      AND a.status NOT IN ('completed', 'cancelled')
      AND COALESCE(a.queue_status, 'waiting') IN ('waiting', 'called')
      AND a.token_number IS NOT NULL
    ORDER BY COALESCE(a.queue_order, a.token_number) ASC, a.token_number ASC, a.scheduled_time ASC
  `;

  const changes: RecomputedPatientChange[] = [];

  for (let i = 0; i < waitingRows.length; i++) {
    const row = waitingRows[i];
    const newPos = i + 1;
    const waitMins = i * avgMins;
    const autoEtaIso = new Date(baseMs + waitMins * 60_000).toISOString();
    const isManual = row.eta_source === 'manual' && Boolean(row.estimated_start_at);

    if (isManual) {
      await tx`
        UPDATE public.appointments
        SET queue_position = ${newPos},
            queue_order = ${newPos},
            updated_at = NOW()
        WHERE aid = ${row.aid}
      `;
    } else {
      await tx`
        UPDATE public.appointments
        SET queue_position = ${newPos},
            queue_order = ${newPos},
            estimated_wait_minutes = ${waitMins},
            estimated_start_at = ${autoEtaIso},
            eta_source = 'auto',
            updated_at = NOW()
        WHERE aid = ${row.aid}
      `;
    }

    const oldPos = row.queue_position != null ? Number(row.queue_position) : null;
    const oldEta = row.estimated_start_at ? new Date(row.estimated_start_at).toISOString() : null;
    const newEta = isManual ? oldEta! : autoEtaIso;

    if (oldPos !== null && oldPos !== newPos) {
      changes.push({
        aid: row.aid,
        uid: row.uid,
        tokenNumber: Number(row.token_number),
        oldPosition: oldPos,
        newPosition: newPos,
        oldEta,
        newEta,
      });
    }
  }

  return changes;
}

/**
 * Atomically assigns the next daily token for (did, clinic_id, scheduled_date) when a
 * doctor accepts an offline appointment. Uses an advisory transaction lock + `doctor_queue_state`
 * so concurrent acceptances never allocate duplicate tokens.
 */
export async function assignOfflineTokenInTx(
  tx: any,
  params: {
    aid: string;
    did: string;
    scheduledDate: string;
    scheduledTime?: string | null;
    clinicId?: string | null;
    actorUid: string;
    timezone?: string;
  },
) {
  const queueDate = String(params.scheduledDate).slice(0, 10);
  const tz = params.timezone || 'Asia/Kolkata';

  // Serialize token issuance for (did, queueDate) within this transaction
  const lockKey = `offline_token:${params.did}:${queueDate}`;
  await tx`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

  const [existing] = await tx`
    SELECT aid, token_number, queue_position, estimated_start_at, queue_status
    FROM public.appointments
    WHERE aid = ${params.aid} AND did = ${params.did}
    LIMIT 1
  `;

  if (!existing) {
    throw new Error('Appointment not found');
  }

  // Idempotent: if token was already assigned, ensure active status & return it
  if (existing.token_number != null) {
    return {
      tokenNumber: Number(existing.token_number),
      queuePosition: existing.queue_position != null ? Number(existing.queue_position) : 1,
      estimatedStartAt: existing.estimated_start_at,
      alreadyAssigned: true,
    };
  }

  const [existingMax] = await tx`
    SELECT COALESCE(MAX(token_number), 0)::int AS max_token
    FROM public.appointments
    WHERE did = ${params.did}
      AND scheduled_date = ${queueDate}::date
      AND token_number IS NOT NULL
  `;
  const nextTokenSeed = Number(existingMax?.max_token || 0) + 1;

  const [qState] = await tx`
    INSERT INTO public.doctor_queue_state (did, queue_date, last_issued_token, clinic_id, timezone)
    VALUES (${params.did}, ${queueDate}::date, ${nextTokenSeed}, ${params.clinicId ?? null}, ${tz})
    ON CONFLICT (did, queue_date)
    DO UPDATE SET
      last_issued_token = GREATEST(doctor_queue_state.last_issued_token + 1, ${nextTokenSeed}),
      clinic_id = COALESCE(doctor_queue_state.clinic_id, ${params.clinicId ?? null}),
      updated_at = NOW()
    RETURNING last_issued_token, avg_consult_minutes
  `;

  const tokenNumber = Number(qState.last_issued_token);
  const avgMins = Math.max(5, Number(qState.avg_consult_minutes || 15));

  await tx`
    UPDATE public.appointments
    SET token_number = ${tokenNumber},
        queue_order = ${tokenNumber},
        queue_status = 'waiting',
        eta_source = 'auto',
        service_timezone = ${tz},
        updated_at = NOW()
    WHERE aid = ${params.aid} AND did = ${params.did}
  `;

  await recomputeQueuePositionsAndEtasInTx(tx, params.did, queueDate, avgMins);

  const [updated] = await tx`
    SELECT token_number, queue_position, estimated_start_at, estimated_wait_minutes
    FROM public.appointments
    WHERE aid = ${params.aid}
    LIMIT 1
  `;

  await recordQueueAudit(tx, {
    did: params.did,
    aid: params.aid,
    actorUid: params.actorUid,
    actorRole: 'doctor',
    action: 'token_assigned',
    newValue: {
      token_number: tokenNumber,
      queue_position: updated?.queue_position ?? null,
      estimated_start_at: updated?.estimated_start_at ?? null,
      queue_date: queueDate,
    },
  });

  return {
    tokenNumber,
    queuePosition: Number(updated?.queue_position || 1),
    estimatedStartAt: updated?.estimated_start_at || null,
    estimatedWaitMinutes: Number(updated?.estimated_wait_minutes || 0),
    alreadyAssigned: false,
  };
}

/**
 * Releases active queue position when an offline appointment is cancelled while
 * preserving the original `token_number` for audit history.
 */
export async function releaseOfflineTokenOnCancelInTx(
  tx: any,
  params: {
    aid: string;
    did: string;
    scheduledDate: string;
    actorUid: string;
    actorRole: 'doctor' | 'patient';
    reason?: string | null;
  },
) {
  const queueDate = String(params.scheduledDate).slice(0, 10);

  const [prev] = await tx`
    SELECT token_number, queue_position, queue_status
    FROM public.appointments
    WHERE aid = ${params.aid}
    LIMIT 1
  `;

  await tx`
    UPDATE public.appointments
    SET queue_status = 'cancelled',
        queue_position = NULL,
        queue_order = NULL,
        updated_at = NOW()
    WHERE aid = ${params.aid} AND did = ${params.did}
  `;

  const changes = await recomputeQueuePositionsAndEtasInTx(tx, params.did, queueDate);

  await recordQueueAudit(tx, {
    did: params.did,
    aid: params.aid,
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    action: 'token_cancelled',
    previousValue: prev
      ? {
          token_number: prev.token_number,
          queue_position: prev.queue_position,
          queue_status: prev.queue_status,
        }
      : null,
    newValue: { queue_status: 'cancelled', reason: params.reason ?? null },
  });

  return changes;
}
