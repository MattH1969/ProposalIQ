export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { fileName, fileType, fileSize, cloudStoragePath, isPublic, projectId } = body ?? {};

    if (!fileName || !projectId || !cloudStoragePath) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const userId = (session.user as any)?.id;
    const project = await prisma.project.findFirst({ where: { id: projectId, userId } });
    if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });

    const document = await prisma.document.create({
      data: {
        fileName: fileName ?? 'unknown',
        fileType: fileType ?? 'unknown',
        fileSize: fileSize ?? 0,
        cloudStoragePath: cloudStoragePath ?? '',
        isPublic: isPublic ?? false,
        projectId,
      },
    });

    return NextResponse.json(document);
  } catch (error: any) {
    console.error('Create document error:', error);
    return NextResponse.json({ error: 'Failed to create document record' }, { status: 500 });
  }
}
