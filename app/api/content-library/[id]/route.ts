export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/api-auth';
import { prisma } from '@/lib/db';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = user.id;

    const existing = await prisma.contentLibraryItem.findFirst({ where: { id: params.id, userId } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const body = await request.json();
    const item = await prisma.contentLibraryItem.update({
      where: { id: params.id },
      data: {
        title: body?.title ?? existing.title,
        content: body?.content ?? existing.content,
        category: body?.category ?? existing.category,
        tags: body?.tags !== undefined ? body.tags : existing.tags,
      },
    });

    return NextResponse.json(item);
  } catch (error: any) {
    console.error('Update content item error:', error);
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = user.id;

    const existing = await prisma.contentLibraryItem.findFirst({ where: { id: params.id, userId } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await prisma.contentLibraryItem.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete content item error:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
