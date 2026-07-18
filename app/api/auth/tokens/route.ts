export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/db';
import { generateApiToken } from '@/lib/api-auth';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session.user as any).id;
  const tokens = await prisma.apiToken.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      prefix: true,
      lastUsedAt: true,
      expiresAt: true,
      createdAt: true,
    },
  });
  return NextResponse.json({ tokens });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = (session.user as any).id;
  let body: any = {};
  try {
    body = await request.json();
  } catch {}
  const name = String(body?.name ?? '').trim() || 'CLI Token';
  if (name.length > 80) {
    return NextResponse.json({ error: 'Name too long (max 80)' }, { status: 400 });
  }

  const { rawToken, tokenHash, prefix } = generateApiToken();

  const created = await prisma.apiToken.create({
    data: {
      userId,
      name,
      tokenHash,
      prefix,
    },
    select: {
      id: true,
      name: true,
      prefix: true,
      createdAt: true,
    },
  });

  // Return raw token ONCE; we never expose it again.
  return NextResponse.json({
    token: created,
    rawToken,
  });
}
