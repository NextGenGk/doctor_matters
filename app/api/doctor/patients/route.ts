import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { requireDoctor } from '@/lib/authz';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
    const auth = await requireDoctor();
    if (!auth.ok) return auth.response;

    try {
        const doctor = { did: auth.data.did };

        // Build the directory from booked appointments, one row per person
        // (patients.uid). Grouping by uid instead of pid keeps a patient from
        // appearing multiple times even if their record has more than one pid.
        const appointmentRows = await sql`
            SELECT 
                p.uid,
                (array_agg(a.pid ORDER BY a.scheduled_date DESC NULLS LAST, a.created_at DESC NULLS LAST))[1] AS pid,
                COUNT(*)::int AS total_appointments,
                MAX(a.scheduled_date) AS last_appointment_date,
                MIN(a.scheduled_date) AS first_appointment_date
            FROM appointments a
            JOIN patients p ON p.pid = a.pid
            WHERE a.did = ${doctor.did}
            GROUP BY p.uid
        `;

        if (!appointmentRows || appointmentRows.length === 0) {
            return NextResponse.json({ success: true, patients: [] });
        }

        const patientIds = appointmentRows.map(r => r.pid);
        const patientUids = appointmentRows.map(r => r.uid);

        const [patients, prescriptionCounts, adherenceRecords] = await Promise.all([
            sql`
                SELECT p.pid, p.uid, p.date_of_birth, p.gender, p.blood_group, p.allergies, p.chronic_conditions,
                       u.name, u.email, u.phone, u.profile_image_url
                FROM patients p
                JOIN users u ON p.uid = u.uid
                WHERE p.pid = ANY(${patientIds}::uuid[])
            `,
            sql`
                SELECT p.uid, COUNT(*)::int AS count
                FROM prescriptions pr
                JOIN patients p ON p.pid = pr.pid
                WHERE pr.did = ${doctor.did} AND p.uid = ANY(${patientUids}::uuid[])
                GROUP BY p.uid
            `,
            sql`
                SELECT p.uid, ma.is_taken, ma.is_skipped, ma.scheduled_date, ma.scheduled_time
                FROM medication_adherence ma
                JOIN patients p ON p.pid = ma.pid
                WHERE p.uid = ANY(${patientUids}::uuid[])
            `,
        ]);

        const prescriptionByUid = new Map<string, number>(
            prescriptionCounts.map((r: any): [string, number] => [r.uid, Number(r.count) || 0])
        );
        const adherenceByUid = new Map<string, any[]>();
        for (const row of adherenceRecords as any[]) {
            const list = adherenceByUid.get(row.uid) || [];
            list.push(row);
            adherenceByUid.set(row.uid, list);
        }

        const enrichedPatients = patients.map((patient: any) => {
            const aptSummary = appointmentRows.find((r: any) => r.uid === patient.uid);
            const records = adherenceByUid.get(patient.uid) || [];
            const takenCount = records.filter(r => r.is_taken).length;
            const adherenceRate = records.length > 0
                ? Math.round((takenCount / records.length) * 100)
                : 0;

            return {
                ...patient,
                user: { name: patient.name, email: patient.email, phone: patient.phone, profile_image_url: patient.profile_image_url },
                total_appointments: aptSummary?.total_appointments || 0,
                last_appointment_date: aptSummary?.last_appointment_date,
                first_appointment_date: aptSummary?.first_appointment_date,
                adherenceRate,
                prescriptionCount: prescriptionByUid.get(patient.uid) || 0,
                recentAdherence: records.slice(-7),
            };
        });

        return NextResponse.json({ success: true, patients: enrichedPatients });
    } catch (error: any) {
        console.error('[API] Patients fetch error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
