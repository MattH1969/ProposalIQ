export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }
    const userId = (session.user as any)?.id;
    const body = await request.json();
    const { projectId } = body ?? {};

    if (!projectId) {
      return new Response(JSON.stringify({ error: 'Project ID required' }), { status: 400 });
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, userId },
      include: { documents: true },
    });

    if (!project) {
      return new Response(JSON.stringify({ error: 'Project not found' }), { status: 404 });
    }

    const extractedTexts = (project?.documents ?? [])
      .filter((d: any) => d?.extractedText)
      .map((d: any) => `--- Document: ${d?.fileName ?? 'Unknown'} ---\n${d?.extractedText ?? ''}`)
      .join('\n\n');

    if (!extractedTexts) {
      return new Response(JSON.stringify({ error: 'No extracted text found. Please upload and extract documents first.' }), { status: 400 });
    }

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
            content: `You are an expert RFP analyst. Extract all requirements, questions, and evaluation criteria from the provided RFP document text. Categorize each item.`,
          },
          {
            role: 'user',
            content: `Analyze the following RFP document and extract all requirements, questions, and evaluation criteria.\n\nFor each item extracted, provide:\n- number: sequential number starting from 1\n- category: one of "Technical", "Management", "Compliance", "Financial", "Experience", "Staffing", "General", or "Other"\n- title: a short title (max 10 words)\n- description: the full requirement description\n- priority: "high", "medium", or "low"\n\nPlease respond in JSON format with the following structure:\n{\n  "requirements": [\n    {\n      "number": 1,\n      "category": "Technical",\n      "title": "Short title",\n      "description": "Full description",\n      "priority": "high"\n    }\n  ]\n}\nRespond with raw JSON only. Do not include code blocks, markdown, or any other formatting.\n\nDocument text:\n${extractedTexts}`,
          },
        ],
        stream: true,
        max_tokens: 8000,
        response_format: { type: 'json_object' },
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
      console.error('LLM API error:', errDetail || llmResponse.status);
      const isCredits = typeof errDetail === 'string' && errDetail.toLowerCase().includes('no remaining credits');
      return new Response(
        JSON.stringify({ error: isCredits ? 'AI service credits have been exhausted. Please contact your administrator to restore service.' : 'AI requirement extraction failed. Please try again.' }),
        { status: isCredits ? 503 : 500 }
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const stream = new ReadableStream({
      async start(controller) {
        const reader = llmResponse.body?.getReader();
        if (!reader) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'error', message: 'No response stream' })}\n\n`));
          controller.close();
          return;
        }

        let buffer = '';
        let partialRead = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            partialRead += decoder.decode(value, { stream: true });
            let lines = partialRead.split('\n');
            partialRead = lines.pop() ?? '';

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6);
                if (data === '[DONE]') {
                  // Parse the buffered JSON
                  try {
                    const parsed = JSON.parse(buffer);
                    const reqs = parsed?.requirements ?? [];

                    // Save requirements to database
                    // First remove old ones
                    await prisma.requirement.deleteMany({ where: { projectId } });

                    for (const req of reqs) {
                      await prisma.requirement.create({
                        data: {
                          number: req?.number ?? 0,
                          category: req?.category ?? 'General',
                          title: req?.title ?? 'Untitled',
                          description: req?.description ?? '',
                          priority: req?.priority ?? 'medium',
                          status: 'not_started',
                          projectId,
                        },
                      });
                    }

                    // Update project status
                    await prisma.project.update({
                      where: { id: projectId },
                      data: { status: 'in_progress' },
                    });

                    const finalData = JSON.stringify({ status: 'completed', result: reqs });
                    controller.enqueue(encoder.encode(`data: ${finalData}\n\n`));
                  } catch (parseErr: any) {
                    console.error('JSON parse error:', parseErr, 'Buffer:', buffer?.substring?.(0, 200));
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'error', message: 'Failed to parse requirements' })}\n\n`));
                  }
                  return;
                }
                try {
                  const parsed = JSON.parse(data);
                  buffer += parsed?.choices?.[0]?.delta?.content ?? '';
                  const progressData = JSON.stringify({ status: 'processing', message: 'Analyzing document...' });
                  controller.enqueue(encoder.encode(`data: ${progressData}\n\n`));
                } catch {
                  // Skip invalid JSON chunks
                }
              }
            }
          }

          // If we get here without [DONE], try parsing buffer anyway
          if (buffer) {
            try {
              const parsed = JSON.parse(buffer);
              const reqs = parsed?.requirements ?? [];
              await prisma.requirement.deleteMany({ where: { projectId } });
              for (const req of reqs) {
                await prisma.requirement.create({
                  data: {
                    number: req?.number ?? 0,
                    category: req?.category ?? 'General',
                    title: req?.title ?? 'Untitled',
                    description: req?.description ?? '',
                    priority: req?.priority ?? 'medium',
                    status: 'not_started',
                    projectId,
                  },
                });
              }
              await prisma.project.update({ where: { id: projectId }, data: { status: 'in_progress' } });
              const finalData = JSON.stringify({ status: 'completed', result: reqs });
              controller.enqueue(encoder.encode(`data: ${finalData}\n\n`));
            } catch {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'error', message: 'Failed to parse AI response' })}\n\n`));
            }
          }
        } catch (err: any) {
          console.error('Stream error:', err);
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'error', message: 'Stream processing error' })}\n\n`));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error('Extract requirements error:', error);
    return new Response(JSON.stringify({ error: 'Failed to extract requirements' }), { status: 500 });
  }
}
