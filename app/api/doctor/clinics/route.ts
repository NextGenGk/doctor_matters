import { NextResponse } from 'next/server';
import sql from '@/lib/db';
import { cacheGetOrSet } from '@/lib/cache';
import { DoctorCacheKeys } from '@/lib/cache/keys';

export const revalidate = 120;

export async function GET() {
  try {
    const clinics = await sql`
      SELECT clinic_id, clinic_name, address_line1, address_line2, city, state, country, postal_code, phone, email, website, is_verified
      FROM clinics
      ORDER BY clinic_name ASC
      LIMIT 200
    `;

    return NextResponse.json({
      success: true,
      clinics: clinics || [],
      timestamp: new Date().toISOString(),
    }, {
      headers: {
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600',
      },
    });
  } catch (error: any) {
    console.error('Unexpected error:', error);
    return NextResponse.json({ success: false, error: error.message, clinics: [] }, { status: 500 });
  }
}
