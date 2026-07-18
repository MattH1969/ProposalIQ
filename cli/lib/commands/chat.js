const readline = require('readline');
const { streamRequest, requireAuth } = require('../api');
const output = require('../output');
const { bold, cyan, gray, dim } = output;

async function chatOnce(message, conversationId) {
  const resp = await streamRequest('POST', '/api/chat', {
    body: { message, conversationId },
  });
  if (!resp.body) {
    output.error('No response stream.');
    return null;
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let convId = conversationId || null;
  let finalText = '';
  process.stdout.write('\n' + cyan('Assistant: '));
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';
    for (const part of parts) {
      const lines = part.split('\n');
      const evtLine = lines.find((l) => l.startsWith('event: '));
      const dataLine = lines.find((l) => l.startsWith('data: '));
      if (!evtLine || !dataLine) continue;
      const event = evtLine.substring(7).trim();
      let data = {};
      try {
        data = JSON.parse(dataLine.substring(6));
      } catch {}
      if (event === 'start') {
        convId = data.conversationId || convId;
      } else if (event === 'tool_call') {
        process.stdout.write(dim(`\n  [→ ${data.name}] `));
      } else if (event === 'tool_result') {
        process.stdout.write(dim(`✓`));
      } else if (event === 'message') {
        finalText = data.content || '';
        process.stdout.write('\n' + finalText);
      } else if (event === 'error') {
        output.error('\n' + (data.message || 'Chat error'));
      } else if (event === 'done') {
        process.stdout.write('\n');
      }
    }
  }
  return convId;
}

module.exports = async function chat(args, parseArgs) {
  requireAuth();
  // If a single positional is provided, run in one-shot mode.
  const { positional, flags } = parseArgs(args);
  const initialMsg = positional.join(' ').trim();

  if (initialMsg) {
    await chatOnce(initialMsg, flags.conversation || flags.c);
    return;
  }

  // Interactive REPL
  console.log(bold('Proposal IQ Chat') + gray(' — type your question, blank line to exit'));
  let conversationId = flags.conversation || flags.c || null;
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
    prompt: cyan('You: '),
  });
  rl.prompt();
  rl.on('line', async (line) => {
    const message = line.trim();
    if (!message) {
      rl.close();
      return;
    }
    rl.pause();
    conversationId = await chatOnce(message, conversationId);
    rl.resume();
    rl.prompt();
  });
  rl.on('close', () => {
    console.log(gray('\nBye!'));
    process.exit(0);
  });
};
