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

        const allAppointments = await sql`
            SELECT a.*, p.uid AS patient_uid
            FROM appointments a
            LEFT JOIN patients p ON p.pid = a.pid
            WHERE a.did = ${doctor.did}
        `;

        const now = new Date();
        const todayString = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const toDateString = (d: any) => new Date(d).toISOString().split('T')[0];
        
        // Appointments today or upcoming
        const todayAppointments = allAppointments?.filter(apt => toDateString(apt.scheduled_date) >= todayString && apt.status === 'scheduled').length || 0;

        const pendingApprovals = allAppointments?.filter(apt => apt.status === 'scheduled').length || 0;
        const pendingRequests = allAppointments?.filter(apt => apt.status === 'pending').length || 0;
        
        // Count distinct people, not distinct patient rows or appointments.
        const patientKey = (apt: any) => apt.patient_uid || apt.pid;
        const uniquePatients = new Set(allAppointments?.map(patientKey));
        const totalPatients = uniquePatients.size;

        const prescriptionsRes = await sql`SELECT COUNT(*) as cnt FROM prescriptions WHERE did = ${doctor.did} AND is_active = true`;
        const activePrescriptions = Number(prescriptionsRes[0]?.cnt || 0);

        const thisMonth = now.getMonth();
        const thisYear = now.getFullYear();
        const monthlyRevenue = allAppointments
            ?.filter(apt => {
                const d = new Date(apt.scheduled_date);
                return d.getMonth() === thisMonth && d.getFullYear() === thisYear
                    && apt.payment_status === 'paid' && apt.status !== 'cancelled';
            })
            .reduce((sum) => sum + (Number(doctor.consultation_fee) || 0), 0) || 0;

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const currentMonth = now.getMonth();
        const appointmentsData = [];
        for (let i = 5; i >= 0; i--) {
            const monthIndex = (currentMonth - i + 12) % 12;
            const count = allAppointments?.filter(apt => { const d = new Date(apt.scheduled_date); return d.getMonth() === monthIndex; }).length || 0;
            appointmentsData.push({ month: monthNames[monthIndex], count });
        }

        const patientsData = [];
        for (let i = 3; i >= 0; i--) {
            const weekStart = new Date();
            weekStart.setDate(weekStart.getDate() - (i * 7));
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekEnd.getDate() + 7);
            const weekPatients = new Set(
                allAppointments?.filter(apt => { const d = new Date(apt.scheduled_date); return d >= weekStart && d < weekEnd; }).map(patientKey)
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
