import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { cacheGetOrSet } from '@/lib/cache';
import { DoctorCacheKeys } from '@/lib/cache/keys';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const clinics = await cacheGetOrSet(DoctorCacheKeys.doctorClinics(), 600, async () => {
      const rows = await sql`SELECT * FROM clinics ORDER BY clinic_name ASC`;
      return rows || [];
    });

    return NextResponse.json({
      success: true,
      clinics,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Unexpected error:', error);
    return NextResponse.json({ success: false, error: error.message, clinics: [] }, { status: 500 });
  }
}
