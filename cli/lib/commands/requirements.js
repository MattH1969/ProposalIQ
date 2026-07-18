const { jsonRequest, requireAuth } = require('../api');
const output = require('../output');
const { printJson, printTable, formatStatus, bold, cyan, gray, truncate } = output;

async function listRequirements(projectId, flags) {
  if (!projectId) {
    output.error('Usage: proposaliq requirements list <project-id> [--status <s>] [--priority <p>] [--category <c>]');
    process.exit(1);
  }
  requireAuth();
  const project = await jsonRequest('GET', `/api/projects/${encodeURIComponent(projectId)}`);
  let reqs = project.requirements || [];
  if (flags.status) reqs = reqs.filter((r) => r.status === flags.status);
  if (flags.priority) reqs = reqs.filter((r) => r.priority === flags.priority);
  if (flags.category) reqs = reqs.filter((r) => (r.category || '').toLowerCase().includes(String(flags.category).toLowerCase()));
  if (flags.json) {
    printJson({ projectId, projectName: project.name, count: reqs.length, requirements: reqs });
    return;
  }
  console.log(bold(project.name) + ' — ' + reqs.length + ' requirement(s)');
  console.log('');
  printTable(reqs, [
    { label: '#', value: (r) => '#' + r.number },
    { label: 'TITLE', value: (r) => r.title, maxWidth: 45 },
    { label: 'CATEGORY', value: (r) => r.category, maxWidth: 18 },
    { label: 'PRIORITY', value: (r) => r.priority },
    { label: 'STATUS', value: (r) => r.status, formatter: (v) => formatStatus(v.trim()).padEnd(v.length) },
    { label: 'RESP', value: (r) => (r.response ? '✓' : '') },
    { label: 'ID', value: (r) => r.id, maxWidth: 28 },
  ]);
}

async function showRequirement(id, flags) {
  if (!id) {
    output.error('Usage: proposaliq requirements show <id>');
    process.exit(1);
  }
  requireAuth();
  // No direct GET endpoint per requirement; use chat-tool style: get_requirement via chat is not
  // ideal. Instead, fall back to fetching via /api/projects (the response endpoint requires id only on PUT).
  // We expose a minimal lookup by scanning projects.
  const projects = await jsonRequest('GET', '/api/projects');
  for (const p of projects) {
    const proj = await jsonRequest('GET', `/api/projects/${encodeURIComponent(p.id)}`);
    const r = (proj.requirements || []).find((x) => x.id === id);
    if (r) {
      if (flags.json) {
        printJson({ ...r, project: { id: proj.id, name: proj.name, clientName: proj.clientName } });
        return;
      }
      console.log(bold('#' + r.number + ' ' + r.title));
      console.log(gray(`Project: ${proj.name} • Category: ${r.category} • Priority: ${r.priority} • Status: ${r.status}`));
      console.log('');
      console.log(r.description);
      if (r.response) {
        console.log('');
        console.log(bold('Response') + gray(` (tone: ${r.response.tone})`));
        console.log(r.response.content);
      }
      return;
    }
  }
  output.error('Requirement not found.');
  process.exit(1);
}

module.exports = async function requirements(args, parseArgs) {
  const sub = args[0];
  const rest = args.slice(1);
  const { positional, flags } = parseArgs(rest);
  switch (sub) {
    case 'list':
      return listRequirements(positional[0], flags);
    case 'show':
      return showRequirement(positional[0], flags);
    default:
      output.error('Usage: proposaliq requirements {list|show} [...]');
      process.exit(1);
  }
};
