import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { requireDoctor } from '@/lib/authz';

// Server-side ZegoCloud token generation
// Based on: https://www.zegocloud.com/docs/uikit/callkit-react/quick-start-(with-call-invitation)

export async function POST(request: NextRequest) {
    const auth = await requireDoctor();
    if (!auth.ok) return auth.response;

    try {
        const { roomID, userName } = await request.json();

        if (!roomID) {
            return NextResponse.json(
                { success: false, error: 'Missing required parameters' },
                { status: 400 }
            );
        }

        const appID = parseInt(process.env.ZEGO_APP_ID || process.env.NEXT_PUBLIC_ZEGO_APP_ID || '', 10);
        const serverSecret = process.env.ZEGO_SERVER_SECRET;

        if (!appID || !serverSecret) {
            console.error('[ZEGO TOKEN] Missing credentials');
            return NextResponse.json(
                { success: false, error: 'ZegoCloud credentials not configured' },
                { status: 500 }
            );
        }

        const authenticatedUserID = auth.data.clerkId;
        const resolvedName = String(userName || auth.data.name || 'Doctor');

        // Generate token using ZegoCloud algorithm
        const token = generateToken04(appID, authenticatedUserID, serverSecret, 3600, '');

        return NextResponse.json({
            success: true,
            token,
            appID,
            userID: authenticatedUserID,
            userName: resolvedName,
            roomID,
        });
    } catch (error: any) {
        console.error('[ZEGO TOKEN] Error:', error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}

// ZegoCloud Token Generation Algorithm (Token04)
// Reference: https://www.zegocloud.com/docs/uikit/callkit-react/authentication-and-kit-token
function generateToken04(
    appId: number,
    userId: string,
    secret: string,
    effectiveTimeInSeconds: number,
    payload: string
): string {
    // Create header
    const header = {
        alg: 'HS256',
        typ: 'JWT',
    };

    // Create payload
    const currentTime = Math.floor(Date.now() / 1000);
    const tokenPayload = {
        app_id: appId,
        user_id: userId,
        nonce: Math.floor(Math.random() * 2147483647),
        ctime: currentTime,
        expire: currentTime + effectiveTimeInSeconds,
        payload: payload || '',
    };

    // Encode header and payload
    const headerEncoded = base64UrlEncode(JSON.stringify(header));
    const payloadEncoded = base64UrlEncode(JSON.stringify(tokenPayload));

    // Create signature
    const signatureInput = `${headerEncoded}.${payloadEncoded}`;
    const signature = crypto
        .createHmac('sha256', secret)
        .update(signatureInput)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');

    // Combine to create token
    const token = `${headerEncoded}.${payloadEncoded}.${signature}`;

    return token;
}

function base64UrlEncode(str: string): string {
    return Buffer.from(str)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
}
