const { jsonRequest, requireAuth } = require('../api');
const output = require('../output');
const {
  printJson,
  printTable,
  formatStatus,
  formatDate,
  bold,
  cyan,
  gray,
  truncate,
} = output;

async function listProjects(flags) {
  requireAuth();
  let projects = await jsonRequest('GET', '/api/projects');
  if (flags.status) projects = projects.filter((p) => p.status === flags.status);
  if (flags.search) {
    const q = String(flags.search).toLowerCase();
    projects = projects.filter(
      (p) => p.name?.toLowerCase().includes(q) || p.clientName?.toLowerCase().includes(q)
    );
  }
  if (flags.json) {
    printJson(projects);
    return;
  }
  printTable(projects, [
    { label: 'ID', value: (r) => r.id, maxWidth: 28 },
    { label: 'NAME', value: (r) => r.name, maxWidth: 35 },
    { label: 'CLIENT', value: (r) => r.clientName, maxWidth: 25 },
    { label: 'STATUS', value: (r) => r.status, formatter: (v) => formatStatus(v.trim()).padEnd(v.length) },
    { label: 'REQS', value: (r) => `${r.completedCount ?? 0}/${r._count?.requirements ?? 0}` },
    { label: 'DEADLINE', value: (r) => formatDate(r.rfpDeadline) },
  ]);
  console.log('');
  console.log(gray(`Showing ${projects.length} project(s).`));
}

async function showProject(id, flags) {
  if (!id) {
    output.error('Usage: proposaliq projects show <id>');
    process.exit(1);
  }
  requireAuth();
  const project = await jsonRequest('GET', `/api/projects/${encodeURIComponent(id)}`);
  if (flags.json) {
    printJson(project);
    return;
  }
  console.log(bold(project.name));
  console.log(gray(`Client: ${project.clientName} • Status: ${project.status} • Created: ${formatDate(project.createdAt)}`));
  if (project.description) {
    console.log('');
    console.log(project.description);
  }
  console.log('');
  console.log(bold(`Documents (${project.documents?.length ?? 0})`));
  for (const d of project.documents || []) {
    console.log(`  • ${d.fileName} ${gray(`(${d.fileType}, ${d.fileSize} bytes)`)}`);
  }
  console.log('');
  console.log(bold(`Requirements (${project.requirements?.length ?? 0})`));
  for (const r of project.requirements || []) {
    const hasResp = r.response ? cyan('  [response]') : '';
    console.log(`  ${gray('#' + r.number)} ${truncate(r.title, 60)} ${gray('[' + r.priority + ']')} ${formatStatus(r.status)}${hasResp}`);
    console.log('    ' + gray('id: ' + r.id));
  }
}

async function createProject(flags) {
  if (!flags.name || !flags.client) {
    output.error('Usage: proposaliq projects create --name <name> --client <client> [--description <d>] [--deadline <YYYY-MM-DD>]');
    process.exit(1);
  }
  requireAuth();
  const project = await jsonRequest('POST', '/api/projects', {
    body: {
      name: flags.name,
      clientName: flags.client,
      description: flags.description || null,
      rfpDeadline: flags.deadline || null,
    },
  });
  if (flags.json) {
    printJson(project);
    return;
  }
  output.success(`Created project ${project.name} (${project.id}).`);
}

async function updateProject(id, flags) {
  if (!id) {
    output.error('Usage: proposaliq projects update <id> [--name <n>] [--client <c>] [--status <s>] [--description <d>] [--deadline <date>]');
    process.exit(1);
  }
  requireAuth();
  const body = {};
  if (flags.name) body.name = flags.name;
  if (flags.client) body.clientName = flags.client;
  if (flags.status) body.status = flags.status;
  if (flags.description !== undefined) body.description = flags.description;
  if (flags.deadline !== undefined) body.rfpDeadline = flags.deadline || null;
  if (Object.keys(body).length === 0) {
    output.warn('No updates supplied.');
    return;
  }
  const project = await jsonRequest('PATCH', `/api/projects/${encodeURIComponent(id)}`, { body });
  if (flags.json) {
    printJson(project);
    return;
  }
  output.success(`Updated project ${project.id}.`);
}

async function deleteProject(id, flags) {
  if (!id) {
    output.error('Usage: proposaliq projects delete <id>');
    process.exit(1);
  }
  requireAuth();
  await jsonRequest('DELETE', `/api/projects/${encodeURIComponent(id)}`);
  output.success(`Deleted project ${id}.`);
}

module.exports = async function projects(args, parseArgs) {
  const sub = args[0];
  const rest = args.slice(1);
  const { positional, flags } = parseArgs(rest);
  switch (sub) {
    case 'list':
      return listProjects(flags);
    case 'show':
      return showProject(positional[0], flags);
    case 'create':
      return createProject(flags);
    case 'update':
      return updateProject(positional[0], flags);
    case 'delete':
      return deleteProject(positional[0], flags);
    default:
      output.error(
        `Usage: proposaliq projects {list|show|create|update|delete} [...]`
      );
      process.exit(1);
  }
};
