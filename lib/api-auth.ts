import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/db';
import crypto from 'crypto';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  authMethod: 'session' | 'apiToken';
  tokenId?: string;
}

/**
 * Hashes a raw token using SHA-256 (deterministic, fast lookup).
 */
export function hashApiToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Generates a new API token in format: piq_<random> with prefix for display.
 * Returns the raw token (only shown once) and its hash for storage.
 */
export function generateApiToken(): { rawToken: string; tokenHash: string; prefix: string } {
  const randomPart = crypto.randomBytes(32).toString('base64url');
  const rawToken = `piq_${randomPart}`;
  const tokenHash = hashApiToken(rawToken);
  const prefix = rawToken.substring(0, 8) + '...' + rawToken.substring(rawToken.length - 4);
  return { rawToken, tokenHash, prefix };
}

/**
 * Resolve the authenticated user from either:
 *   1) Bearer token: Authorization: Bearer piq_xxx
 *   2) NextAuth session cookie
 *
 * Returns null if neither is valid.
 */
export async function getAuthenticatedUser(request: Request): Promise<AuthenticatedUser | null> {
  // Try Bearer token first
  try {
    const authHeader = request.headers.get('authorization') || request.headers.get('Authorization');
    if (authHeader?.toLowerCase().startsWith('bearer ')) {
      const rawToken = authHeader.substring(7).trim();
      if (rawToken && rawToken.startsWith('piq_')) {
        const tokenHash = hashApiToken(rawToken);
        const apiToken = await prisma.apiToken.findUnique({
          where: { tokenHash },
          include: { user: true },
        });
        if (apiToken) {
          // Check expiry
          if (apiToken.expiresAt && apiToken.expiresAt < new Date()) {
            return null;
          }
          // Update lastUsedAt asynchronously
          prisma.apiToken
            .update({
              where: { id: apiToken.id },
              data: { lastUsedAt: new Date() },
            })
            .catch(() => {});
          return {
            id: apiToken.user.id,
            email: apiToken.user.email,
            name: apiToken.user.name,
            role: apiToken.user.role,
            authMethod: 'apiToken',
            tokenId: apiToken.id,
          };
        }
      }
    }
  } catch (e) {
    // fall through to session check
  }

  // Fall back to NextAuth session
  try {
    const session = await getServerSession(authOptions);
    if (session?.user) {
      const user = session.user as any;
      if (user?.id && user?.email) {
        return {
          id: user.id,
          email: user.email,
          name: user.name ?? null,
          role: user.role ?? 'user',
          authMethod: 'session',
        };
      }
    }
  } catch (e) {
    // ignore
  }

  return null;
}
