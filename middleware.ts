import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    return NextResponse.next();
  },
  {
    pages: { signIn: '/login' },
    callbacks: {
      authorized({ token, req }) {
        const path = req.nextUrl.pathname;
        if (path === '/') return true;
        const publicPaths = ['/login', '/signup', '/forgot-password', '/reset-password', '/api/auth', '/api/signup', '/api/forgot-password', '/api/reset-password'];
        if (publicPaths.some((p) => path.startsWith(p))) return true;
        // Allow API routes presenting a Bearer token to pass through; the
        // route handler itself will validate the API token and return 401 if invalid.
        if (path.startsWith('/api/')) {
          const auth = req.headers.get('authorization') || req.headers.get('Authorization');
          if (auth?.toLowerCase().startsWith('bearer ')) return true;
        }
        return !!token;
      },
    },
  }
);

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
