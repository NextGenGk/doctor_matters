import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { requireDoctor } from '@/lib/authz';

export const dynamic = 'force-dynamic';

async function deleteClerkUser(clerkId: string): Promise<{ ok: boolean; status?: number }> {
  const secret = (process.env.CLERK_SECRET_KEY || '').trim();
  if (!secret || !clerkId) return { ok: false };

  const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(clerkId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${secret}`,
    },
  });

  return { ok: res.ok || res.status === 404, status: res.status };
}

export async function DELETE() {
  const auth = await requireDoctor();
  if (!auth.ok) return auth.response;

  const { uid, did, clerkId } = auth.data;

  try {
    const dbResult = await sql.begin(async (txClient) => {
      const tx = txClient as unknown as typeof sql;

      const [refs] = await tx`
        SELECT
          EXISTS(SELECT 1 FROM appointments WHERE did = ${did}) AS has_appts,
          EXISTS(SELECT 1 FROM prescriptions WHERE did = ${did}) AS has_rx,
          EXISTS(SELECT 1 FROM finance_transactions WHERE did = ${did}) AS has_tx
      `;

      const mustRetainRecords = Boolean(refs?.has_appts || refs?.has_rx || refs?.has_tx);

      await tx`DELETE FROM push_tokens WHERE uid = ${uid}`.catch(() => []);
      await tx`DELETE FROM notifications WHERE uid = ${uid}`.catch(() => []);

      if (mustRetainRecords) {
        await tx`
          UPDATE users
          SET
            auth_id = NULL,
            is_active = false,
            is_verified = false,
            name = 'Deleted Practitioner',
            email = ${`deleted_${uid}@deleted.aurasutra.local`},
            phone = NULL,
            profile_image_url = NULL,
            updated_at = NOW()
          WHERE uid = ${uid}
        `;
        await tx`
          UPDATE doctors
          SET
            is_verified = false,
            updated_at = NOW()
          WHERE did = ${did}
        `;
      } else {
        await tx`DELETE FROM doctors WHERE did = ${did}`;
        await tx`DELETE FROM users WHERE uid = ${uid}`;
      }

      return { mustRetainRecords };
    });

    const clerkResult = await deleteClerkUser(clerkId);
    if (!clerkResult.ok) {
      console.error('[doctor/account DELETE] Clerk user deletion failed', {
        uid,
        status: clerkResult.status,
      });
    }

    return NextResponse.json({
      success: true,
      deleted: true,
      clerkDeleted: clerkResult.ok,
      retainedClinicalOrFinancialRecords: dbResult.mustRetainRecords,
    });
  } catch (err) {
    console.error('[doctor/account DELETE] Error:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to delete account' },
      { status: 500 }
    );
  }
}
