// Tiny stdin prompts. No external deps.
const readline = require('readline');

function question(query, { silent = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    if (silent) {
      // Hide echoed input for sensitive entries.
      const stdin = process.stdin;
      const onData = (char) => {
        const ch = char.toString('utf8');
        if (ch === '\n' || ch === '\r' || ch === '\u0004') {
          stdin.removeListener('data', onData);
        } else {
          // Clear the line and rewrite the prompt without typed characters
          process.stdout.clearLine?.(1);
          readline.cursorTo(process.stdout, query.length);
        }
      };
      stdin.on('data', onData);
    }
    rl.question(query, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

module.exports = { question };
