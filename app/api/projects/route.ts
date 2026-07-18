export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/api-auth';
import { prisma } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = user.id;

    const projects = await prisma.project.findMany({
      where: { userId },
      include: {
        _count: { select: { requirements: true, documents: true } },
        requirements: { select: { status: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const result = (projects ?? []).map((p: any) => {
      const completedCount = (p?.requirements ?? []).filter((r: any) => r?.status === 'completed')?.length ?? 0;
      const { requirements, ...rest } = p ?? {};
      return { ...(rest ?? {}), completedCount };
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Get projects error:', error);
    return NextResponse.json({ error: 'Failed to fetch projects' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = user.id;
    const body = await request.json();
    const { name, clientName, description, rfpDeadline } = body ?? {};

    if (!name || !clientName) {
      return NextResponse.json({ error: 'Name and client name are required' }, { status: 400 });
    }

    const project = await prisma.project.create({
      data: {
        name,
        clientName,
        description: description ?? null,
        rfpDeadline: rfpDeadline ? new Date(rfpDeadline) : null,
        userId,
      },
    });

    return NextResponse.json(project);
  } catch (error: any) {
    console.error('Create project error:', error);
    return NextResponse.json({ error: 'Failed to create project' }, { status: 500 });
  }
}
