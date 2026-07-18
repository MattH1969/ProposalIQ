export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/db';
import { getFileUrl } from '@/lib/s3';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = (session.user as any)?.id;

    const document = await prisma.document.findFirst({
      where: { id: params.id },
      include: { project: true },
    });

    if (!document || document?.project?.userId !== userId) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    // Get the file from S3
    const fileUrl = await getFileUrl(document.cloudStoragePath, document.isPublic);
    const fileResponse = await fetch(fileUrl);
    if (!fileResponse.ok) {
      return NextResponse.json({ error: 'Failed to download file from storage' }, { status: 500 });
    }

    const arrayBuffer = await fileResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    let extractedText = '';

    const fileType = (document.fileType ?? '').toLowerCase();

    if (fileType === 'application/pdf' || (document.fileName ?? '').toLowerCase().endsWith('.pdf')) {
      // Use LLM API to extract text from PDF
      const base64String = buffer.toString('base64');
      const llmResponse = await fetch('https://apps.abacus.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.ABACUSAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-5.4-mini',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'file',
                  file: {
                    filename: document.fileName ?? 'document.pdf',
                    file_data: `data:application/pdf;base64,${base64String}`,
                  },
                },
                {
                  type: 'text',
                  text: 'Extract ALL text content from this document. Return the complete text, preserving structure, headings, numbered lists, and formatting as much as possible. Do not summarize - return the full text.',
                },
              ],
            },
          ],
          max_tokens: 16000,
        }),
      });

      if (!llmResponse.ok) {
        let errDetail = '';
        try {
          const errBody = await llmResponse.json();
          errDetail = errBody?.error ?? '';
        } catch { /* ignore */ }
        console.error('LLM API error (text extraction):', errDetail || llmResponse.status);
        const isCredits = typeof errDetail === 'string' && errDetail.toLowerCase().includes('no remaining credits');
        return NextResponse.json(
          { error: isCredits ? 'AI service credits have been exhausted. Please contact your administrator to restore service.' : 'Failed to extract text from PDF. Please try again.' },
          { status: isCredits ? 503 : 500 }
        );
      }

      const llmData = await llmResponse.json();
      extractedText = llmData?.choices?.[0]?.message?.content ?? '';
    } else if (
      fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      (document.fileName ?? '').toLowerCase().endsWith('.docx')
    ) {
      // Use mammoth for DOCX
      const mammoth = require('mammoth');
      try {
        const result = await mammoth.extractRawText({ buffer });
        extractedText = result?.value ?? '';
      } catch {
        try {
          const result = await mammoth.extractRawText({ arrayBuffer });
          extractedText = result?.value ?? '';
        } catch (e2: any) {
          return NextResponse.json({ error: 'Failed to extract text from DOCX' }, { status: 500 });
        }
      }
    } else if (
      fileType === 'text/plain' ||
      (document.fileName ?? '').toLowerCase().endsWith('.txt')
    ) {
      extractedText = buffer.toString('utf-8');
    } else {
      return NextResponse.json({ error: 'Unsupported file type for extraction' }, { status: 400 });
    }

    // Save extracted text
    await prisma.document.update({
      where: { id: params.id },
      data: { extractedText },
    });

    return NextResponse.json({ extractedText });
  } catch (error: any) {
    console.error('Extract text error:', error);
    return NextResponse.json({ error: 'Failed to extract text' }, { status: 500 });
  }
}
