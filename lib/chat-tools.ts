import { prisma } from '@/lib/db';

/**
 * Tool definitions for the LLM. These are JSON schemas describing each tool.
 * The LLM will return tool calls referencing these by name.
 */
export const CHAT_TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'list_projects',
      description:
        "Lists the user's RFP/proposal projects. Use this when the user asks to see, find, or summarize their projects, or when they reference a project by name and you need to look up its ID.",
      parameters: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: ['draft', 'in_progress', 'completed'],
            description: 'Optional filter by project status.',
          },
          search: {
            type: 'string',
            description: 'Optional search query matched against project name or client name.',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_project',
      description:
        'Get full details of a single project including documents, requirements, and responses. Use after list_projects to drill into a specific project.',
      parameters: {
        type: 'object',
        properties: {
          projectId: {
            type: 'string',
            description: 'The ID of the project (cuid).',
          },
        },
        required: ['projectId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_requirements',
      description:
        'List requirements within a project, optionally filtered by status, priority, or category. Use to find requirements that need attention.',
      parameters: {
        type: 'object',
        properties: {
          projectId: {
            type: 'string',
            description: 'The project ID to scope the search to.',
          },
          status: {
            type: 'string',
            enum: ['not_started', 'in_progress', 'completed'],
          },
          priority: {
            type: 'string',
            enum: ['high', 'medium', 'low'],
          },
          category: {
            type: 'string',
            description: 'Filter by category (case-insensitive partial match).',
          },
        },
        required: ['projectId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_requirement',
      description: 'Get full details of a single requirement, including its current response if any.',
      parameters: {
        type: 'object',
        properties: {
          requirementId: {
            type: 'string',
            description: 'The requirement ID (cuid).',
          },
        },
        required: ['requirementId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_content_library',
      description:
        "Search the user's reusable content library by keyword, category, or tags. Returns matching items the user can incorporate into responses.",
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Free-text search across title, content, and tags.',
          },
          category: {
            type: 'string',
            description: 'Filter by category (exact match).',
          },
          limit: {
            type: 'integer',
            description: 'Max results to return (default 10, max 25).',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'generate_response_draft',
      description:
        'Generate a draft proposal response for a specific requirement. Returns the generated text. The user can then review and save it through the Response Builder UI.',
      parameters: {
        type: 'object',
        properties: {
          requirementId: {
            type: 'string',
            description: 'The requirement to generate a response for.',
          },
          tone: {
            type: 'string',
            enum: ['formal', 'conversational', 'technical'],
            description: 'Tone for the response. Default: formal.',
          },
          additionalContext: {
            type: 'string',
            description: 'Optional extra context or guidance for the draft.',
          },
        },
        required: ['requirementId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'project_status_summary',
      description:
        'Return a high-level summary across ALL of the user\'s projects: counts by status, total open requirements, projects nearing deadline. Use for dashboard-style questions.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
];

// ----------------------------------------------------------------------------
// Tool implementations
// ----------------------------------------------------------------------------

function trim(value: string | null | undefined, max = 600): string {
  if (!value) return '';
  if (value.length <= max) return value;
  return value.substring(0, max) + '\u2026';
}

async function listProjects(userId: string, args: any) {
  const where: any = { userId };
  if (args?.status) where.status = args.status;
  if (args?.search) {
    const q = String(args.search);
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { clientName: { contains: q, mode: 'insensitive' } },
    ];
  }
  const projects = await prisma.project.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    take: 50,
    include: {
      _count: { select: { requirements: true } },
      requirements: {
        where: { status: 'completed' },
        select: { id: true },
      },
    },
  });
  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    clientName: p.clientName,
    description: trim(p.description, 200),
    status: p.status,
    rfpDeadline: p.rfpDeadline,
    requirementCount: p._count.requirements,
    completedCount: p.requirements.length,
    updatedAt: p.updatedAt,
  }));
}

async function getProject(userId: string, args: any) {
  if (!args?.projectId) return { error: 'projectId required' };
  const project = await prisma.project.findFirst({
    where: { id: String(args.projectId), userId },
    include: {
      documents: { select: { id: true, fileName: true, fileType: true, fileSize: true, createdAt: true } },
      requirements: {
        orderBy: { number: 'asc' },
        include: { response: { select: { id: true, tone: true, content: true } } },
      },
    },
  });
  if (!project) return { error: 'Project not found' };
  return {
    id: project.id,
    name: project.name,
    clientName: project.clientName,
    description: project.description,
    status: project.status,
    rfpDeadline: project.rfpDeadline,
    documents: project.documents,
    requirementCount: project.requirements.length,
    requirements: project.requirements.map((r) => ({
      id: r.id,
      number: r.number,
      category: r.category,
      title: r.title,
      description: trim(r.description, 400),
      priority: r.priority,
      status: r.status,
      hasResponse: !!r.response,
      responsePreview: r.response ? trim(r.response.content, 200) : null,
    })),
  };
}

async function listRequirements(userId: string, args: any) {
  if (!args?.projectId) return { error: 'projectId required' };
  // Validate ownership first
  const project = await prisma.project.findFirst({
    where: { id: String(args.projectId), userId },
    select: { id: true, name: true },
  });
  if (!project) return { error: 'Project not found or not accessible' };
  const where: any = { projectId: project.id };
  if (args?.status) where.status = args.status;
  if (args?.priority) where.priority = args.priority;
  if (args?.category) where.category = { contains: String(args.category), mode: 'insensitive' };
  const reqs = await prisma.requirement.findMany({
    where,
    orderBy: { number: 'asc' },
    take: 100,
    include: { response: { select: { id: true } } },
  });
  return {
    projectName: project.name,
    count: reqs.length,
    requirements: reqs.map((r) => ({
      id: r.id,
      number: r.number,
      category: r.category,
      title: r.title,
      description: trim(r.description, 300),
      priority: r.priority,
      status: r.status,
      hasResponse: !!r.response,
    })),
  };
}

async function getRequirement(userId: string, args: any) {
  if (!args?.requirementId) return { error: 'requirementId required' };
  const r = await prisma.requirement.findFirst({
    where: { id: String(args.requirementId), project: { userId } },
    include: {
      project: { select: { id: true, name: true, clientName: true } },
      response: true,
    },
  });
  if (!r) return { error: 'Requirement not found' };
  return {
    id: r.id,
    number: r.number,
    category: r.category,
    title: r.title,
    description: r.description,
    priority: r.priority,
    status: r.status,
    project: r.project,
    response: r.response
      ? { id: r.response.id, tone: r.response.tone, content: r.response.content }
      : null,
  };
}

async function searchContentLibrary(userId: string, args: any) {
  const limit = Math.min(Math.max(Number(args?.limit ?? 10) || 10, 1), 25);
  const where: any = { userId };
  const conditions: any[] = [];
  if (args?.query) {
    const q = String(args.query);
    conditions.push(
      { title: { contains: q, mode: 'insensitive' } },
      { content: { contains: q, mode: 'insensitive' } },
      { tags: { contains: q, mode: 'insensitive' } },
    );
  }
  if (conditions.length > 0) where.OR = conditions;
  if (args?.category) where.category = String(args.category);
  const items = await prisma.contentLibraryItem.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    take: limit,
  });
  return items.map((it) => ({
    id: it.id,
    title: it.title,
    category: it.category,
    tags: it.tags,
    contentPreview: trim(it.content, 400),
  }));
}

async function generateResponseDraft(userId: string, args: any) {
  if (!args?.requirementId) return { error: 'requirementId required' };
  const requirement = await prisma.requirement.findFirst({
    where: { id: String(args.requirementId), project: { userId } },
    include: { project: { include: { documents: true } } },
  });
  if (!requirement) return { error: 'Requirement not found' };

  const tone = (args?.tone ?? 'formal') as 'formal' | 'conversational' | 'technical';
  const toneGuide: Record<string, string> = {
    formal: 'Use a professional, formal tone suitable for government or enterprise proposals.',
    conversational: 'Use a friendly, approachable conversational tone while remaining professional.',
    technical: 'Use a detailed, technical tone with specific terminology and data-driven language.',
  };
  const rfpContext = (requirement.project.documents ?? [])
    .filter((d) => d.extractedText)
    .map((d) => d.extractedText ?? '')
    .join('\n\n')
    .substring(0, 6000);

  const llmResp = await fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-5.4-mini',
      messages: [
        {
          role: 'system',
          content: `You are an expert proposal writer. ${toneGuide[tone]} Write a compelling response to the given RFP requirement. Be specific, structured, and actionable.`,
        },
        {
          role: 'user',
          content: `Write a proposal response for this requirement:\n\nRequirement #${requirement.number}: ${requirement.title}\nCategory: ${requirement.category}\nDescription: ${requirement.description}\n\n${args?.additionalContext ? `Additional context: ${args.additionalContext}\n\n` : ''}${rfpContext ? `RFP Document Context:\n${rfpContext}` : ''}`,
        },
      ],
      max_tokens: 1200,
    }),
  });
  if (!llmResp.ok) {
    return { error: 'Draft generation failed' };
  }
  const data = await llmResp.json();
  const draft = data?.choices?.[0]?.message?.content ?? '';
  return {
    requirementId: requirement.id,
    requirementNumber: requirement.number,
    requirementTitle: requirement.title,
    tone,
    draft,
    note: 'This is a draft preview. To save, open the Response Builder for this requirement.',
  };
}

async function projectStatusSummary(userId: string) {
  const projects = await prisma.project.findMany({
    where: { userId },
    include: {
      _count: { select: { requirements: true } },
      requirements: {
        where: { status: 'completed' },
        select: { id: true },
      },
    },
  });
  const now = new Date();
  const upcoming = projects
    .filter((p) => p.rfpDeadline && p.rfpDeadline > now)
    .sort((a, b) => (a.rfpDeadline!.getTime() - b.rfpDeadline!.getTime()))
    .slice(0, 5);
  const totalRequirements = projects.reduce((acc, p) => acc + p._count.requirements, 0);
  const totalCompleted = projects.reduce((acc, p) => acc + p.requirements.length, 0);
  return {
    totalProjects: projects.length,
    byStatus: {
      draft: projects.filter((p) => p.status === 'draft').length,
      in_progress: projects.filter((p) => p.status === 'in_progress').length,
      completed: projects.filter((p) => p.status === 'completed').length,
    },
    totalRequirements,
    totalCompletedResponses: totalCompleted,
    openRequirements: totalRequirements - totalCompleted,
    upcomingDeadlines: upcoming.map((p) => ({
      id: p.id,
      name: p.name,
      clientName: p.clientName,
      rfpDeadline: p.rfpDeadline,
      status: p.status,
    })),
  };
}

export async function executeChatTool(
  userId: string,
  toolName: string,
  args: any,
): Promise<any> {
  try {
    switch (toolName) {
      case 'list_projects':
        return await listProjects(userId, args);
      case 'get_project':
        return await getProject(userId, args);
      case 'list_requirements':
        return await listRequirements(userId, args);
      case 'get_requirement':
        return await getRequirement(userId, args);
      case 'search_content_library':
        return await searchContentLibrary(userId, args);
      case 'generate_response_draft':
        return await generateResponseDraft(userId, args);
      case 'project_status_summary':
        return await projectStatusSummary(userId);
      default:
        return { error: `Unknown tool: ${toolName}` };
    }
  } catch (e: any) {
    return { error: e?.message ?? 'Tool execution failed' };
  }
}
