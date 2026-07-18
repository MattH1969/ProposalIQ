export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/api-auth';
import { prisma } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = user.id;

    const items = await prisma.contentLibraryItem.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json(items ?? []);
  } catch (error: any) {
    console.error('Get content library error:', error);
    return NextResponse.json({ error: 'Failed to fetch content library' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = user.id;
    const body = await request.json();
    const { title, content, category, tags } = body ?? {};

    if (!title || !content) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    const item = await prisma.contentLibraryItem.create({
      data: {
        title: title ?? '',
        content: content ?? '',
        category: category ?? 'General',
        tags: tags ?? null,
        userId,
      },
    });

    return NextResponse.json(item);
  } catch (error: any) {
    console.error('Create content library item error:', error);
    return NextResponse.json({ error: 'Failed to create item' }, { status: 500 });
  }
}
