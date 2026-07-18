const { streamRequest, jsonRequest, requireAuth } = require('../api');
const output = require('../output');

async function generateResponse(requirementId, flags) {
  if (!requirementId) {
    output.error('Usage: proposaliq response generate <requirement-id> [--tone formal|conversational|technical] [--context <text>]');
    process.exit(1);
  }
  requireAuth();
  const tone = flags.tone || 'formal';
  const resp = await streamRequest('POST', '/api/ai/generate-response', {
    body: {
      requirementId,
      tone,
      additionalContext: flags.context || flags.additionalContext || '',
    },
  });

  if (!resp.body) {
    output.error('No response stream.');
    process.exit(1);
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  process.stdout.write('\n');
  let collected = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    // Abacus AI streaming format = SSE-like but content flows directly. Parse "data:" lines.
    const chunk = decoder.decode(value);
    // Split into lines
    for (const line of chunk.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('data: ')) {
        const data = trimmed.substring(6);
        if (data === '[DONE]') continue;
        try {
          const parsed = JSON.parse(data);
          const piece = parsed?.choices?.[0]?.delta?.content;
          if (piece) {
            process.stdout.write(piece);
            collected += piece;
          }
        } catch {
          // not JSON — might be raw content; fall through
        }
      }
    }
  }
  process.stdout.write('\n');
  if (flags.save) {
    if (!collected) {
      output.warn('No content captured to save.');
      return;
    }
    await jsonRequest('PUT', `/api/requirements/${encodeURIComponent(requirementId)}/response`, {
      body: { content: collected, tone },
    });
    output.success('Response saved.');
  }
}

async function saveResponse(requirementId, flags) {
  if (!requirementId || !flags.content) {
    output.error('Usage: proposaliq response save <requirement-id> --content <text> [--tone <t>]');
    process.exit(1);
  }
  requireAuth();
  const resp = await jsonRequest('PUT', `/api/requirements/${encodeURIComponent(requirementId)}/response`, {
    body: { content: flags.content, tone: flags.tone || 'formal' },
  });
  if (flags.json) {
    output.printJson(resp);
    return;
  }
  output.success('Response saved.');
}

module.exports = async function response(args, parseArgs) {
  const sub = args[0];
  const rest = args.slice(1);
  const { positional, flags } = parseArgs(rest);
  switch (sub) {
    case 'generate':
      return generateResponse(positional[0], flags);
    case 'save':
      return saveResponse(positional[0], flags);
    default:
      output.error('Usage: proposaliq response {generate|save} <requirement-id> [...]');
      process.exit(1);
  }
};
