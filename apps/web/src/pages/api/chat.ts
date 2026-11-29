import type { APIRoute } from 'astro';
import { answeredQuestions, getUniversity, isMember } from '@unibuddy/data';
import { answerQuestion, type Answer } from '../../lib/answer';
import { serverEnv } from '../../lib/env';
import { getSession } from '../../lib/session';
import { describeCapabilities, isCapabilityQuestion } from '../../lib/capabilities';
import { planAction } from '../../lib/uni-actions';
import { connectorUrl, listUniTools, type UniTool } from '../../lib/uni-connectors';

export const POST: APIRoute = async ({ request, cookies }) => {
  const body = await request.json().catch(() => ({}));
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 500) : '';
  // A procedure picked from the actions panel (its name), instead of guessed from the text
  const pickedTool = typeof body.tool === 'string' ? body.tool.slice(0, 80) : undefined;
  if (!question) return Response.json({ error: 'Empty question' }, { status: 400 });

  // The session decides what the assistant may read and do. The browser never sends stories or roles.
  const session = getSession(cookies);
  const env = serverEnv();

  // The procedures this university offers, straight from its MCP server (none if it has no server or it is down)
  const url = isMember(session) ? connectorUrl(session.universityId, env) : null;
  const university = getUniversity(session.universityId)?.name ?? 'your university';
  let tools: UniTool[] = [];
  if (url) {
    try {
      tools = await listUniTools(url);
    } catch (error) {
      console.error(`Could not reach ${university}'s MCP server:`, error);
    }
  }

  // 0. "What can you do?": both sources, for this person
  if (!pickedTool && isCapabilityQuestion(question)) {
    return Response.json({
      answer: describeCapabilities(question, session, tools),
      sources: [],
      hiddenCount: 0,
      contact: null,
      usedModel: false,
      related: answeredQuestions(session).slice(0, 3).map((q) => q.text),
    } satisfies Answer);
  }

  // 1. A procedure: picked from the panel, or recognised in the message
  if (pickedTool && !tools.some((t) => t.name === pickedTool)) {
    return Response.json({ answer: 'This procedure is not available for you.', sources: [], hiddenCount: 0, contact: null, usedModel: false } satisfies Answer);
  }
  if (url && tools.length > 0) {
    try {
      const plan = await planAction(question, tools, university, url, env, pickedTool);
      if (plan?.kind === 'proposal') {
        return Response.json({
          answer: `I can do that with ${university}. Check the details and confirm:`,
          action: plan.proposal,
          sources: [],
          hiddenCount: 0,
          contact: null,
          usedModel: Boolean(env.OPENAI_API_KEY) && !pickedTool,
        } satisfies Answer);
      }
      if (plan?.kind === 'info') {
        return Response.json({
          answer: plan.text,
          info: plan.card ?? undefined,
          sources: [],
          hiddenCount: 0,
          contact: null,
          usedModel: false,
        } satisfies Answer);
      }
    } catch (error) {
      // The university's server failed: carry on with the student stories
      console.error(`${university}'s procedure failed:`, error);
    }
  }

  // 2. Everything else: answers from the student stories this person may see
  return Response.json(await answerQuestion(question, session, env));
};
