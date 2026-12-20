import { auth, currentUser } from '@clerk/nextjs/server';
import { verifyToken, createClerkClient } from '@clerk/backend';

export interface ClerkUser {
    id: string | null;
    email: string | null;
    given_name: string | null;
    family_name: string | null;
    picture: string | null;
}

const CLERK_USER_CACHE_TTL_MS = 5 * 60 * 1000;
const CLERK_API_TIMEOUT_MS = 4000;
const clerkUserCache = new Map<string, { user: ClerkUser; expiresAt: number }>();

function getCachedClerkUser(userId: string): ClerkUser | null {
    const entry = clerkUserCache.get(userId);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
        clerkUserCache.delete(userId);
        return null;
    }
    return entry.user;
}

function setCachedClerkUser(userId: string, user: ClerkUser) {
    if (clerkUserCache.size > 500) {
        clerkUserCache.clear();
    }
    clerkUserCache.set(userId, { user, expiresAt: Date.now() + CLERK_USER_CACHE_TTL_MS });
}

export async function verifyClerkUser(req?: Request): Promise<ClerkUser | null> {
    try {
        // 1. Try bearer token from request headers (mobile clients)
        if (req) {
            const authHeader = req.headers.get('authorization') || req.headers.get('Authorization');
            if (!authHeader) {
                console.warn('[verifyClerkUser] No Authorization header present on request');
            } else if (authHeader.startsWith('Bearer ')) {
                const token = authHeader.replace(/^Bearer\s+/i, '').trim();
                if (!token) {
                    console.warn('[verifyClerkUser] Bearer token is empty');
                } else if (token.startsWith('user_')) {
                    console.warn('[verifyClerkUser] Token appears to be a user ID instead of JWT');
                } else {
                    try {
                        const verifiedToken = await verifyToken(token, {
                            secretKey: process.env.CLERK_SECRET_KEY,
                            jwtKey: process.env.CLERK_JWT_KEY,
                        });
                        const userId = verifiedToken.sub;
                        if (userId) {
                            const cached = getCachedClerkUser(userId);
                            if (cached) return cached;
                            try {
                                const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
                                const user = await Promise.race([
                                    clerk.users.getUser(userId),
                                    new Promise<never>((_, reject) =>
                                        setTimeout(() => reject(new Error('Clerk getUser timeout')), CLERK_API_TIMEOUT_MS)
                                    ),
                                ]);
                                const resolved: ClerkUser = {
                                    id: userId,
                                    email: user.emailAddresses?.[0]?.emailAddress || null,
                                    given_name: user.firstName || null,
                                    family_name: user.lastName || null,
                                    picture: user.imageUrl || null,
                                };
                                setCachedClerkUser(userId, resolved);
                                return resolved;
                            } catch (userErr: any) {
                                return {
                                    id: userId,
                                    email: (verifiedToken as any).email || null,
                                    given_name: (verifiedToken as any).first_name || null,
                                    family_name: (verifiedToken as any).last_name || null,
                                    picture: null,
                                };
                            }
                        }
                    } catch (tokenErr: any) {
                        console.warn('[verifyClerkUser] Token verification error:', tokenErr.message || tokenErr);
                    }
                }
            }
        }

        // 2. Fall back to standard session auth() (web cookies)
        const { userId } = await auth();

        if (!userId) {
            return null;
        }

        const user = await currentUser();

        if (!user) {
            return {
                id: userId,
                email: null,
                given_name: null,
                family_name: null,
                picture: null,
            };
        }

        return {
            id: userId,
            email: user.emailAddresses?.[0]?.emailAddress || null,
            given_name: user.firstName || null,
            family_name: user.lastName || null,
            picture: user.imageUrl || null,
        };
    } catch (error: any) {
        console.error('[verifyClerkUser] Error:', error.message || error);
        return null;
    }
}
