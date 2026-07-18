export const dynamic = 'force-dynamic';

import { getAuthenticatedUser } from '@/lib/api-auth';
import { prisma } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }
    const userId = user.id;
    const body = await request.json();
    const { requirementId, tone, additionalContext } = body ?? {};

    if (!requirementId) {
      return new Response(JSON.stringify({ error: 'Requirement ID required' }), { status: 400 });
    }

    const requirement = await prisma.requirement.findFirst({
      where: { id: requirementId },
      include: {
        project: {
          include: { documents: true },
        },
      },
    });

    if (!requirement || requirement?.project?.userId !== userId) {
      return new Response(JSON.stringify({ error: 'Requirement not found' }), { status: 404 });
    }

    const rfpContext = (requirement?.project?.documents ?? [])
      .filter((d: any) => d?.extractedText)
      .map((d: any) => d?.extractedText ?? '')
      .join('\n\n')
      .substring(0, 8000);

    const toneGuide = {
      formal: 'Use a professional, formal tone suitable for government or enterprise proposals.',
      conversational: 'Use a friendly, approachable conversational tone while remaining professional.',
      technical: 'Use a detailed, technical tone with specific terminology and data-driven language.',
    };

    const selectedTone = toneGuide[(tone ?? 'formal') as keyof typeof toneGuide] ?? toneGuide.formal;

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
            role: 'system',
            content: `You are an expert proposal writer. Write a compelling, detailed response to the given RFP requirement. ${selectedTone} Structure your response with clear paragraphs. Be specific and actionable.`,
          },
          {
            role: 'user',
            content: `Write a proposal response for the following requirement:\n\nRequirement #${requirement?.number ?? 0}: ${requirement?.title ?? ''}\nCategory: ${requirement?.category ?? 'General'}\nDescription: ${requirement?.description ?? ''}\n\n${additionalContext ? `Additional context: ${additionalContext}\n\n` : ''}${rfpContext ? `RFP Document Context (for reference):\n${rfpContext}` : ''}\n\nProvide a comprehensive response that directly addresses this requirement.`,
          },
        ],
        stream: true,
        max_tokens: 4000,
      }),
    });

    if (!llmResponse.ok) {
      let errDetail = '';
      try {
        const errBody = await llmResponse.json();
        errDetail = errBody?.error ?? '';
      } catch {
        errDetail = await llmResponse.text().catch(() => '');
      }
      console.error('LLM API error (generate response):', errDetail || llmResponse.status);
      const isCredits = typeof errDetail === 'string' && errDetail.toLowerCase().includes('no remaining credits');
      return new Response(
        JSON.stringify({ error: isCredits ? 'AI service credits have been exhausted. Please contact your administrator to restore service.' : 'AI response generation failed. Please try again.' }),
        { status: isCredits ? 503 : 500 }
      );
    }

    // Stream text directly back to client
    const stream = new ReadableStream({
      async start(controller) {
        const reader = llmResponse.body?.getReader();
        const decoder = new TextDecoder();
        const encoder = new TextEncoder();

        if (!reader) {
          controller.close();
          return;
        }

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value);
            controller.enqueue(encoder.encode(chunk));
          }
        } catch (error: any) {
          console.error('Stream error:', error);
          controller.error(error);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error('Generate response error:', error);
    return new Response(JSON.stringify({ error: 'Failed to generate response' }), { status: 500 });
  }
}
