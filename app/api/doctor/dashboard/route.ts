import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { requireDoctor } from '@/lib/authz';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: NextRequest) {
    const auth = await requireDoctor();
    if (!auth.ok) return auth.response;

    try {
        // The `?uid=` selector is removed; the session is the only identity.
        const [doctor] = await sql`SELECT did, consultation_fee FROM doctors WHERE uid = ${auth.data.uid}`;

        if (!doctor) {
            return NextResponse.json({
                success: true, totalPatients: 0, todayAppointments: 0,
                pendingRequests: 0, activePrescriptions: 0,
                pendingApprovals: 0, monthlyRevenue: 0, appointmentsData: [], patientsData: [],
            });
        }

        const now = new Date();
        const todayString = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

        const [summaryRow, prescriptionsRes, monthlyApptRows, weeklyPatientRows] = await Promise.all([
            sql`
                SELECT
                    COUNT(DISTINCT COALESCE(p.uid, a.pid))::int AS total_patients,
                    COUNT(*) FILTER (WHERE a.scheduled_date >= ${todayString}::date AND a.status = 'scheduled')::int AS today_appointments,
                    COUNT(*) FILTER (WHERE a.status = 'scheduled')::int AS pending_approvals,
                    COUNT(*) FILTER (WHERE a.status = 'pending')::int AS pending_requests,
                    COUNT(*) FILTER (
                        WHERE a.scheduled_date >= ${monthStart}::date
                          AND a.scheduled_date < (${monthStart}::date + INTERVAL '1 month')
                          AND a.payment_status = 'paid'
                          AND a.status != 'cancelled'
                    )::int AS paid_month_count
                FROM appointments a
                LEFT JOIN patients p ON p.pid = a.pid
                WHERE a.did = ${doctor.did}
            `.then((r) => r[0]),
            sql`SELECT COUNT(*)::int as cnt FROM prescriptions WHERE did = ${doctor.did} AND is_active = true`,
            sql`
                SELECT EXTRACT(MONTH FROM scheduled_date)::int - 1 AS month_idx, COUNT(*)::int AS cnt
                FROM appointments
                WHERE did = ${doctor.did}
                  AND scheduled_date >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months'
                GROUP BY 1
            `,
            sql`
                SELECT a.scheduled_date::date AS day, COALESCE(p.uid, a.pid)::text AS patient_key
                FROM appointments a
                LEFT JOIN patients p ON p.pid = a.pid
                WHERE a.did = ${doctor.did}
                  AND a.scheduled_date >= CURRENT_DATE - INTERVAL '28 days'
            `,
        ]);

        const todayAppointments = Number(summaryRow?.today_appointments || 0);
        const pendingApprovals = Number(summaryRow?.pending_approvals || 0);
        const pendingRequests = Number(summaryRow?.pending_requests || 0);
        const totalPatients = Number(summaryRow?.total_patients || 0);
        const activePrescriptions = Number(prescriptionsRes[0]?.cnt || 0);
        const monthlyRevenue = Number(summaryRow?.paid_month_count || 0) * (Number(doctor.consultation_fee) || 0);

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const currentMonth = now.getMonth();
        const monthlyMap = new Map<number, number>(monthlyApptRows.map((r: any) => [Number(r.month_idx), Number(r.cnt || 0)]));
        const appointmentsData = [];
        for (let i = 5; i >= 0; i--) {
            const monthIndex = (currentMonth - i + 12) % 12;
            appointmentsData.push({ month: monthNames[monthIndex], count: monthlyMap.get(monthIndex) || 0 });
        }

        const patientsData = [];
        for (let i = 3; i >= 0; i--) {
            const weekStart = new Date();
            weekStart.setHours(0, 0, 0, 0);
            weekStart.setDate(weekStart.getDate() - (i * 7));
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekEnd.getDate() + 7);
            const weekPatients = new Set(
                weeklyPatientRows
                    .filter((row: any) => {
                        const d = new Date(row.day);
                        return d >= weekStart && d < weekEnd;
                    })
                    .map((row: any) => row.patient_key)
            );
            patientsData.push({ date: `Week ${4 - i}`, patients: weekPatients.size });
        }

        return NextResponse.json({
            success: true, totalPatients, todayAppointments, pendingApprovals,
            pendingRequests, activePrescriptions,
            monthlyRevenue, appointmentsData, patientsData,
        });
    } catch (error) {
        console.error('Dashboard API error:', error);
        return NextResponse.json({ error: 'Failed to fetch dashboard data' }, { status: 500 });
    }
}
