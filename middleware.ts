import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const isPublicRoute = createRouteMatcher([
  '/',
  '/about(.*)',
  '/contact(.*)',
  '/vision(.*)',
  '/disclaimer(.*)',
  '/privacy-policy(.*)',
  '/terms-and-conditions(.*)',
  '/refund-policy(.*)',
  '/unauthorized(.*)',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api(.*)',
]);

export default clerkMiddleware(async (auth, req) => {
  if (!req.nextUrl.pathname.startsWith('/api')) {
    return NextResponse.redirect('https://aurasutra.org/', 308);
  }

  try {
    if (!isPublicRoute(req)) {
      await auth();
    }
  } catch (error) {
    console.error('Clerk middleware error:', error);
    if (!isPublicRoute(req)) {
      return NextResponse.redirect(new URL('/sign-in', req.url));
    }
  }
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
