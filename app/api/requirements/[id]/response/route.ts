export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/api-auth';
import { prisma } from '@/lib/db';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = user.id;

    const body = await request.json();
    const { content, tone } = body ?? {};

    const requirement = await prisma.requirement.findFirst({
      where: { id: params.id },
      include: { project: true, response: true },
    });

    if (!requirement || requirement?.project?.userId !== userId) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    let response;
    if (requirement?.response) {
      response = await prisma.response.update({
        where: { id: requirement.response.id },
        data: { content: content ?? '', tone: tone ?? 'formal' },
      });
    } else {
      response = await prisma.response.create({
        data: {
          content: content ?? '',
          tone: tone ?? 'formal',
          requirementId: params.id,
        },
      });
    }

    // Update requirement status
    const newStatus = (content ?? '').trim() ? 'completed' : 'in_progress';
    await prisma.requirement.update({
      where: { id: params.id },
      data: { status: newStatus },
    });

    return NextResponse.json(response);
  } catch (error: any) {
    console.error('Save response error:', error);
    return NextResponse.json({ error: 'Failed to save response' }, { status: 500 });
  }
}
