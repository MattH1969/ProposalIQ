const { jsonRequest, requireAuth } = require('../api');
const output = require('../output');
const { printJson, printTable, bold, cyan, gray, truncate } = output;

async function listLibrary(flags) {
  requireAuth();
  let items = await jsonRequest('GET', '/api/content-library');
  if (flags.category) items = items.filter((i) => (i.category || '').toLowerCase() === String(flags.category).toLowerCase());
  if (flags.json) {
    printJson(items);
    return;
  }
  printTable(items, [
    { label: 'ID', value: (r) => r.id, maxWidth: 28 },
    { label: 'TITLE', value: (r) => r.title, maxWidth: 40 },
    { label: 'CATEGORY', value: (r) => r.category },
    { label: 'TAGS', value: (r) => r.tags || '', maxWidth: 30 },
  ]);
  console.log('');
  console.log(gray(`Showing ${items.length} item(s).`));
}

async function showItem(id, flags) {
  if (!id) {
    output.error('Usage: proposaliq library show <id>');
    process.exit(1);
  }
  requireAuth();
  const items = await jsonRequest('GET', '/api/content-library');
  const item = items.find((i) => i.id === id);
  if (!item) {
    output.error('Not found.');
    process.exit(1);
  }
  if (flags.json) {
    printJson(item);
    return;
  }
  console.log(bold(item.title));
  console.log(gray(`Category: ${item.category}${item.tags ? ' • Tags: ' + item.tags : ''}`));
  console.log('');
  console.log(item.content);
}

async function createItem(flags) {
  if (!flags.title || !flags.content) {
    output.error('Usage: proposaliq library create --title <t> --content <c> [--category <c>] [--tags <t>]');
    process.exit(1);
  }
  requireAuth();
  const item = await jsonRequest('POST', '/api/content-library', {
    body: {
      title: flags.title,
      content: flags.content,
      category: flags.category || 'General',
      tags: flags.tags || null,
    },
  });
  if (flags.json) {
    printJson(item);
    return;
  }
  output.success(`Created "${item.title}" (${item.id}).`);
}

async function deleteItem(id, flags) {
  if (!id) {
    output.error('Usage: proposaliq library delete <id>');
    process.exit(1);
  }
  requireAuth();
  await jsonRequest('DELETE', `/api/content-library/${encodeURIComponent(id)}`);
  output.success(`Deleted item ${id}.`);
}

module.exports = async function library(args, parseArgs) {
  const sub = args[0];
  const rest = args.slice(1);
  const { positional, flags } = parseArgs(rest);
  switch (sub) {
    case 'list':
      return listLibrary(flags);
    case 'show':
      return showItem(positional[0], flags);
    case 'create':
      return createItem(flags);
    case 'delete':
      return deleteItem(positional[0], flags);
    default:
      output.error('Usage: proposaliq library {list|show|create|delete} [...]');
      process.exit(1);
  }
};
