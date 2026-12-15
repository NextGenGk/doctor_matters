import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { requireDoctor } from '@/lib/authz';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const auth = await requireDoctor();
        if (!auth.ok) return auth.response;

        // Sync patient medication adherence alerts for this doctor (e.g. patients with doses scheduled today)
        try {
            const todayStr = new Date().toISOString().split('T')[0];
            const patientAdherence = await sql`
                SELECT DISTINCT pt.pid, u.name as patient_name, u.profile_image_url as patient_image, ma.medicine_name, ma.scheduled_time
                FROM medication_adherence ma
                JOIN prescriptions pr ON ma.prescription_id = pr.prescription_id
                JOIN patients pt ON ma.pid = pt.pid
                JOIN users u ON pt.uid = u.uid
                WHERE pr.did = ${auth.data.did}
                  AND ma.scheduled_date = ${todayStr}
                  AND (ma.is_taken IS FALSE OR ma.is_taken IS NULL)
                ORDER BY ma.scheduled_time ASC
                LIMIT 5
            `;

            for (const item of patientAdherence) {
                const notifTitle = 'Patient Medication Reminder: ' + (item.patient_name || 'Patient');
                const notifBody = (item.patient_name || 'Your patient') + ' has a scheduled dose of ' + item.medicine_name + ' at ' + String(item.scheduled_time).substring(0, 5) + '.';
                
                const [existing] = await sql`
                    SELECT notification_id FROM notifications
                    WHERE uid = ${auth.data.uid}
                      AND title = ${notifTitle}
                      AND created_at::date = CURRENT_DATE
                    LIMIT 1
                `;

                if (!existing) {
                    const metadata = {
                        image_url: item.patient_image || null,
                        avatar_url: item.patient_image || null,
                        patient_name: item.patient_name || 'Patient',
                        pid: item.pid,
                        event_key: `doctor:reminder:${item.pid}:${todayStr}:${item.medicine_name}`,
                    };
                    await sql`
                        INSERT INTO notifications (uid, title, body, type, is_read, metadata)
                        VALUES (
                            ${auth.data.uid},
                            ${notifTitle},
                            ${notifBody},
                            'reminder',
                            false,
                            ${sql.json(metadata)}
                        )
                        ON CONFLICT (uid, ((metadata ->> 'event_key')))
                            WHERE metadata ? 'event_key'
                        DO NOTHING
                    `;
                }
            }
        } catch (doseErr) {
            console.error('Failed to sync doctor medication alerts:', doseErr);
        }

        let notifications = await sql`
            SELECT * FROM notifications
            WHERE uid = ${auth.data.uid}
            ORDER BY created_at DESC
            LIMIT 50
        `;

        if (!notifications || notifications.length === 0) {
            // Seed initial notifications for doctor so the page shows real updates
            await sql`
                INSERT INTO notifications (uid, title, body, type, is_read)
                VALUES 
                    (${auth.data.uid}, 'Welcome to Doctor Portal', 'Your practice workspace is active. You can manage consultations, view patient history, and create digital prescriptions.', 'general', false),
                    (${auth.data.uid}, 'Appointments System Active', 'New patient appointment requests and queue notifications will appear here.', 'general', false)
            `;
            notifications = await sql`
                SELECT * FROM notifications
                WHERE uid = ${auth.data.uid}
                ORDER BY created_at DESC
                LIMIT 50
            `;
        }

        // Resolve the patient name/avatar referenced by the page of notifications
        // with two batched queries. The previous implementation queried once (or
        // more) per notification — up to ~300 sequential queries for 50 rows —
        // which saturated the 5-connection pool and made every other route wait
        // ~60s. Batched lookups keep the whole request to a couple of queries.
        const items: any[] = notifications || [];
        const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        const parseMeta = (n: any) => {
            let meta = n.metadata;
            if (typeof meta === 'string') {
                try { meta = JSON.parse(meta); } catch {}
            }
            if (typeof meta === 'string') {
                try { meta = JSON.parse(meta); } catch {}
            }
            return meta && typeof meta === 'object' ? meta : {};
        };

        const metas = new Map<any, any>();
        const aids = new Set<string>();
        const pids = new Set<string>();
        for (const n of items) {
            const meta = parseMeta(n);
            metas.set(n, meta);
            const aid = meta?.appointment_id || meta?.aid || null;
            const pid = meta?.pid || null;
            if (aid && UUID_RE.test(String(aid))) aids.add(String(aid));
            if (pid && UUID_RE.test(String(pid))) pids.add(String(pid));
        }

        type PatientInfo = { pid: string; patient_name: string | null; profile_image_url: string | null };
        const byAid = new Map<string, PatientInfo>();
        const byPid = new Map<string, PatientInfo>();

        if (aids.size > 0) {
            const rows: any[] = await sql`
                SELECT a.aid, p.pid, u.name AS patient_name, u.profile_image_url
                FROM appointments a
                JOIN patients p ON a.pid = p.pid
                JOIN users u ON p.uid = u.uid
                WHERE a.aid = ANY(${[...aids]}::uuid[]) AND a.did = ${auth.data.did}
            `;
            for (const row of rows) byAid.set(String(row.aid), row);
        }

        if (pids.size > 0) {
            const rows: any[] = await sql`
                SELECT p.pid, u.name AS patient_name, u.profile_image_url
                FROM patients p
                JOIN users u ON p.uid = u.uid
                WHERE p.pid = ANY(${[...pids]}::uuid[])
                  AND EXISTS (
                      SELECT 1 FROM appointments a
                      WHERE a.pid = p.pid AND a.did = ${auth.data.did}
                  )
            `;
            for (const row of rows) byPid.set(String(row.pid), row);
        }

        const enrichedNotifications = items.map((n: any) => {
            const meta = metas.get(n) || {};
            const appointmentId = meta?.appointment_id || meta?.aid || null;
            const patientId = meta?.pid || null;

            let imageUrl = meta?.image_url || meta?.avatar_url || n.image_url || null;
            let patientName = meta?.patient_name || n.patient_name || null;

            const matched =
                (appointmentId ? byAid.get(String(appointmentId)) : undefined) ||
                (patientId ? byPid.get(String(patientId)) : undefined);
            if (matched) {
                imageUrl = imageUrl || matched.profile_image_url || null;
                patientName = patientName || matched.patient_name;
            }

            return {
                ...n,
                image_url: imageUrl,
                avatar_url: imageUrl,
                patient_name: patientName,
            };
        });

        return NextResponse.json({
            success: true,
            notifications: enrichedNotifications || [],
        });
    } catch (error) {
        console.error('Error fetching doctor notifications:', error);
        return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
    }
}
