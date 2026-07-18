export const dynamic = 'force-dynamic';

import { getAuthenticatedUser } from '@/lib/api-auth';
import { prisma } from '@/lib/db';
import { CHAT_TOOL_DEFINITIONS, executeChatTool } from '@/lib/chat-tools';

const SYSTEM_PROMPT = `You are Proposal IQ Assistant — a helpful, expert AI partner for users managing RFP/bid responses.

You have access to TOOLS that let you query the user's projects, requirements, content library, and generate response drafts. Use them whenever the user's question requires real data.

Guidelines:
- Always call a tool first when the user asks about their projects, requirements, content library, or wants a draft response. Don't make up data.
- After receiving tool results, summarize them in clear, friendly language. Use markdown (lists, bold) for readability.
- When the user references a project or requirement by name, call list_projects / list_requirements first to find the ID, then proceed.
- For broad questions like "how am I doing" or "what should I work on next", use project_status_summary first.
- Be concise. Lead with the answer, then supporting detail. If a tool returns nothing, say so plainly.
- Don't reveal raw IDs unless explicitly asked. Refer to projects/requirements by name and number.
- Today's date: ${new Date().toISOString().split('T')[0]}.`;

function sseEvent(event: string, data: any): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400 });
  }

  const message = String(body?.message ?? '').trim();
  if (!message) {
    return new Response(JSON.stringify({ error: 'Message is required' }), { status: 400 });
  }

  let conversationId: string | undefined = body?.conversationId ? String(body.conversationId) : undefined;

  // Verify or create conversation
  let conversation = conversationId
    ? await prisma.chatConversation.findFirst({
        where: { id: conversationId, userId: user.id },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      })
    : null;

  if (!conversation) {
    conversation = await prisma.chatConversation.create({
      data: {
        userId: user.id,
        title: message.length > 60 ? message.substring(0, 60) + '\u2026' : message,
      },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    conversationId = conversation.id;
  }

  // Save the user message to the conversation
  await prisma.chatMessage.create({
    data: {
      conversationId: conversation.id,
      role: 'user',
      content: message,
    },
  });

  // Build messages array for the LLM (history + new message)
  const llmMessages: any[] = [{ role: 'system', content: SYSTEM_PROMPT }];
  for (const m of conversation.messages) {
    if (m.role === 'tool') {
      llmMessages.push({
        role: 'tool',
        content: m.content,
        tool_call_id: m.toolCallId ?? '',
      });
    } else if (m.role === 'assistant' && m.toolCalls) {
      try {
        llmMessages.push({
          role: 'assistant',
          content: m.content || '',
          tool_calls: JSON.parse(m.toolCalls),
        });
      } catch {
        llmMessages.push({ role: 'assistant', content: m.content });
      }
    } else {
      llmMessages.push({ role: m.role, content: m.content });
    }
  }
  llmMessages.push({ role: 'user', content: message });

  const userId = user.id;

  // Stream tool calls + final response back to client via SSE
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (event: string, data: any) =>
        controller.enqueue(enc.encode(sseEvent(event, data)));

      try {
        send('start', { conversationId: conversation!.id });

        // Tool-calling loop (max 5 iterations to prevent infinite loops)
        let finalAssistantContent = '';
        for (let iter = 0; iter < 5; iter++) {
          const llmResp = await fetch('https://apps.abacus.ai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}`,
            },
            body: JSON.stringify({
              model: 'gpt-5.4-mini',
              messages: llmMessages,
              tools: CHAT_TOOL_DEFINITIONS,
              tool_choice: 'auto',
              max_tokens: 2000,
            }),
          });

          if (!llmResp.ok) {
            const errText = await llmResp.text().catch(() => '');
            send('error', { message: 'AI request failed', detail: errText.substring(0, 300) });
            controller.close();
            return;
          }
          const data = await llmResp.json();
          const choice = data?.choices?.[0]?.message;
          if (!choice) {
            send('error', { message: 'AI returned no choice' });
            controller.close();
            return;
          }

          const toolCalls = choice.tool_calls;
          if (toolCalls && Array.isArray(toolCalls) && toolCalls.length > 0) {
            // Persist assistant message with tool_calls
            await prisma.chatMessage.create({
              data: {
                conversationId: conversation!.id,
                role: 'assistant',
                content: choice.content || '',
                toolCalls: JSON.stringify(toolCalls),
              },
            });
            llmMessages.push({
              role: 'assistant',
              content: choice.content || '',
              tool_calls: toolCalls,
            });

            // Execute each tool call
            for (const tc of toolCalls) {
              const fnName = tc?.function?.name;
              let parsedArgs: any = {};
              try {
                parsedArgs = tc?.function?.arguments ? JSON.parse(tc.function.arguments) : {};
              } catch {
                parsedArgs = {};
              }
              send('tool_call', { name: fnName, args: parsedArgs });
              const result = await executeChatTool(userId, fnName, parsedArgs);
              const resultStr = JSON.stringify(result);
              send('tool_result', { name: fnName, result });
              await prisma.chatMessage.create({
                data: {
                  conversationId: conversation!.id,
                  role: 'tool',
                  content: resultStr,
                  toolCallId: tc.id,
                },
              });
              llmMessages.push({
                role: 'tool',
                content: resultStr,
                tool_call_id: tc.id,
              });
            }
            // continue loop to get next assistant turn
            continue;
          }

          // No tool calls => final assistant response
          finalAssistantContent = choice.content || '';
          await prisma.chatMessage.create({
            data: {
              conversationId: conversation!.id,
              role: 'assistant',
              content: finalAssistantContent,
            },
          });
          send('message', { content: finalAssistantContent });
          break;
        }

        // Update conversation timestamp
        await prisma.chatConversation.update({
          where: { id: conversation!.id },
          data: { updatedAt: new Date() },
        });

        send('done', { conversationId: conversation!.id });
        controller.close();
      } catch (err: any) {
        console.error('Chat error:', err);
        try {
          send('error', { message: err?.message ?? 'Chat failed' });
        } catch {}
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
