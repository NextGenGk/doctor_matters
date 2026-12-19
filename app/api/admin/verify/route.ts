import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { requireAdmin, requireClerkSession } from '@/lib/authz';
import { Redis } from '@upstash/redis';

const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? Redis.fromEnv()
    : null;

export const dynamic = 'force-dynamic';

/**
 * Approve or reject a doctor profile.
 *
 * This used to authorise with `ADMIN_VERIFICATION_SECRET || 'secret123'` — a
 * guessable constant that was also emailed out in plaintext in the review link.
 * `ADMIN_VERIFICATION_SECRET` is not set anywhere, so the constant was the live
 * credential and anyone who read the source could verify arbitrary doctors.
 *
 * Authorisation is now a Clerk session with `users.role = 'admin'`. No secret
 * is accepted from the request, so there is nothing to leak through email or
 * referrers.
 */
async function requireVerifyAdmin() {
    const auth = await requireAdmin().catch(() => ({ ok: false as const, response: null as any }));
    if (auth.ok) return { ok: true as const };

    const clerkAuth = await requireClerkSession().catch(() => ({ ok: false as const }));
    if (clerkAuth.ok && 'data' in clerkAuth) {
        const [currentUser] = await sql`SELECT role FROM users WHERE auth_id = ${clerkAuth.data.clerkId} LIMIT 1`;
        if (currentUser && (currentUser.role === 'admin' || currentUser.role === 'project_admin')) {
            return { ok: true as const };
        }
    }

    return {
        ok: false as const,
        response: auth.response || NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 }),
    };
}

export async function GET(request: NextRequest) {
    const adminCheck = await requireVerifyAdmin();
    if (!adminCheck.ok) return adminCheck.response;

    try {
        const url = new URL(request.url);
        const uid = url.searchParams.get('uid');
        if (!uid) {
            return NextResponse.json({ error: 'Doctor UID required' }, { status: 400 });
        }

        const [user] = await sql`SELECT uid, name, email, phone, profile_image_url FROM users WHERE uid = ${uid} LIMIT 1`;
        const [doctor] = await sql`
            SELECT
                d.did, d.uid, d.specialization, d.custom_specializations, d.qualification,
                d.registration_number, d.years_of_experience, d.consultation_fee, d.bio,
                d.clinic_id, d.clinic_name, d.address_line1, d.address_line2, d.city, d.state, d.postal_code,
                d.languages, d.is_verified, d.verification_rejected, d.verification_notes, d.verification_requested,
                d.payout_method, d.bank_name, d.payout_upi_id,
                CASE
                    WHEN d.bank_account_number IS NOT NULL AND LENGTH(d.bank_account_number) >= 4
                    THEN RIGHT(d.bank_account_number, 4)
                    ELSE NULL
                END as bank_account_last4,
                c.clinic_name as joined_clinic_name, c.address_line1 as c_address1, c.city as c_city, c.state as c_state
            FROM doctors d
            LEFT JOIN clinics c ON d.clinic_id = c.clinic_id
            WHERE d.uid = ${uid}
            LIMIT 1
        `;

        if (!user || !doctor) {
            return NextResponse.json({ error: 'Doctor not found' }, { status: 404 });
        }

        const safeDoctor = {
            ...doctor,
            bank_account_number: doctor.bank_account_last4 ? `••••${doctor.bank_account_last4}` : null,
        };

        return NextResponse.json({ success: true, user, doctor: safeDoctor });
    } catch (err: any) {
        return NextResponse.json({ error: err.message || 'Failed to load doctor' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    const adminCheck = await requireVerifyAdmin();
    if (!adminCheck.ok) return adminCheck.response;

    try {
        const body = await request.json();
        const { uid, action, reason } = body;

        if (!uid || !action) {
            return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
        }

        if (action !== 'approve' && action !== 'reject') {
            return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
        }

        if (action === 'approve') {
            await sql`
                UPDATE doctors
                SET is_verified = true, verification_rejected = false, verification_notes = null, verification_requested = false
                WHERE uid = ${uid}
            `;
            await sql`
                UPDATE users
                SET is_verified = true
                WHERE uid = ${uid}
            `;
        } else {
            await sql`
                UPDATE doctors
                SET is_verified = false, verification_rejected = true, verification_notes = ${reason || 'Profile does not meet our guidelines.'}, verification_requested = false
                WHERE uid = ${uid}
            `;
            await sql`
                UPDATE users
                SET is_verified = false
                WHERE uid = ${uid}
            `;
        }

        // Invalidate caches to update doctor's UI in real-time
        if (redis) {
            await redis.del(`completion:${uid}`);
            await redis.del(`profile:${uid}`);
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Verification Action API error:', error);
        return NextResponse.json({ error: 'Failed to process verification' }, { status: 500 });
    }
}
