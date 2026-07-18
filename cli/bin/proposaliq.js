#!/usr/bin/env node
// Proposal IQ CLI entry point.
const { parseArgs } = require('../lib/parse-args');
const output = require('../lib/output');

const { dim, bold, cyan, gray } = output;

const commands = {
  login: require('../lib/commands/login'),
  logout: require('../lib/commands/logout'),
  whoami: require('../lib/commands/whoami'),
  projects: require('../lib/commands/projects'),
  requirements: require('../lib/commands/requirements'),
  response: require('../lib/commands/response'),
  library: require('../lib/commands/library'),
  chat: require('../lib/commands/chat'),
  export: require('../lib/commands/export'),
};

function printHelp() {
  console.log(bold('Proposal IQ CLI') + dim(' v1.0.0'));
  console.log('');
  console.log('USAGE');
  console.log('  ' + cyan('proposaliq') + ' <command> [...args] [--flags]');
  console.log('');
  console.log('ACCOUNT');
  console.log('  login                       Configure API token + host');
  console.log('  logout                      Remove stored credentials');
  console.log('  whoami                      Show current user / config');
  console.log('');
  console.log('PROJECTS');
  console.log('  projects list [--status <status>] [--search <q>]');
  console.log('  projects show <id>');
  console.log('  projects create --name <name> --client <client> [--description <text>]');
  console.log('  projects update <id> [--name <name>] [--status <s>] ...');
  console.log('  projects delete <id>');
  console.log('');
  console.log('REQUIREMENTS');
  console.log('  requirements list <project-id> [--status <s>] [--priority <p>] [--category <c>]');
  console.log('  requirements show <id>');
  console.log('');
  console.log('RESPONSES');
  console.log('  response generate <requirement-id> [--tone formal|conversational|technical]');
  console.log('  response save <requirement-id> --content <text> [--tone <t>]');
  console.log('');
  console.log('CONTENT LIBRARY');
  console.log('  library list [--category <c>]');
  console.log('  library show <id>');
  console.log('  library create --title <t> --content <c> [--category <c>] [--tags <t>]');
  console.log('  library delete <id>');
  console.log('');
  console.log('CHAT');
  console.log('  chat                        Interactive chat REPL');
  console.log('  chat "<question>"           One-shot question');
  console.log('');
  console.log('EXPORT');
  console.log('  export <project-id> --format pdf|docx [-o <path>]');
  console.log('');
  console.log('GLOBAL FLAGS');
  console.log('  --json                      Machine-readable JSON output');
  console.log('  --debug                     Verbose HTTP debug logging');
  console.log('  --help, -h                  Show help');
  console.log('');
  console.log(gray('Set PROPOSALIQ_TOKEN and PROPOSALIQ_HOST env vars to override config.'));
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    printHelp();
    process.exit(0);
  }
  if (argv[0] === '--version' || argv[0] === '-v' || argv[0] === 'version') {
    const pkg = require('../package.json');
    console.log(pkg.version);
    process.exit(0);
  }
  const cmdName = argv[0];
  const cmdArgs = argv.slice(1);
  const cmd = commands[cmdName];
  if (!cmd) {
    output.error(`Unknown command: ${cmdName}`);
    console.log('');
    console.log(gray('Run `proposaliq --help` for available commands.'));
    process.exit(1);
  }
  try {
    await cmd(cmdArgs, parseArgs);
  } catch (e) {
    output.error(`Command failed: ${e?.message ?? e}`);
    if (process.argv.includes('--debug')) console.error(e?.stack);
    process.exit(1);
  }
}

main();
