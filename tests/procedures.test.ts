// Rule 4 in CLAUDE.md: procedures that change something are prepared, never run, until the student confirms.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UniTool } from '../apps/web/src/lib/uni-connectors';

const tools: UniTool[] = [
  {
    name: 'request_certificate',
    title: 'Request a certificate',
    description: '',
    readOnly: false,
    inputSchema: { properties: { type: { enum: ['enrolment', 'transcript'] }, language: { enum: ['en', 'es'] } }, required: ['type', 'language'] },
  },
  {
    name: 'book_office_hours',
    title: 'Book office hours',
    description: '',
    readOnly: false,
    inputSchema: { properties: { professor: { enum: ['Prof. Anna Klein'] }, date: { description: 'YYYY-MM-DD' } }, required: ['professor', 'date'] },
  },
  { name: 'get_deadlines', title: 'Upcoming deadlines', description: '', readOnly: true, inputSchema: {} },
];

// No real university in tests: a fake connector that records every call
const callUniTool = vi.fn(async () => ({ ok: true, text: 'done', data: { deadlines: [{ item: 'Course selection', date: '2027-01-15' }] } }));
vi.mock('../apps/web/src/lib/uni-connectors', () => ({
  callUniTool,
  listUniTools: vi.fn(async () => tools),
  connectorUrl: (universityId: string | null) => (universityId === 'demo' ? 'http://fake-uni/mcp' : null),
}));

const { planAction } = await import('../apps/web/src/lib/uni-actions');
const { POST: runAction } = await import('../apps/web/src/pages/api/uni-action');
const { POST: chat } = await import('../apps/web/src/pages/api/chat');
const { context } = await import('./helpers');

const plan = (q: string) => planAction(q, tools, 'Demo University', 'http://fake-uni/mcp', {} as never);

beforeEach(() => callUniTool.mockClear());

describe('procedures with a university', () => {
  it('a certificate request is only prepared as a form, never sent', async () => {
    const result = await plan('Request my transcript in Spanish');
    expect(result?.kind).toBe('proposal');
    if (result?.kind === 'proposal') expect(result.proposal.values).toMatchObject({ type: 'transcript', language: 'es' });
    expect(callUniTool).not.toHaveBeenCalled();
  });

  it('works in Spanish too', async () => {
    const result = await plan('Necesito mi certificado de matrícula');
    expect(result?.kind).toBe('proposal');
    expect(callUniTool).not.toHaveBeenCalled();
  });

  it('booking office hours is only prepared', async () => {
    expect((await plan('Book office hours with Prof. Klein tomorrow'))?.kind).toBe('proposal');
    expect(callUniTool).not.toHaveBeenCalled();
  });

  it('read-only questions (deadlines) are answered straight away', async () => {
    const result = await plan('What are the upcoming deadlines?');
    expect(result?.kind).toBe('info');
    expect(callUniTool).toHaveBeenCalledWith('http://fake-uni/mcp', 'get_deadlines', {});
  });

  it('student-life questions are not procedures', async () => {
    expect(await plan('Which neighbourhood is best to live in?')).toBeNull();
  });

  it('only signed-in members of a connected university can confirm a procedure', async () => {
    const body = { tool: 'request_certificate', values: { type: 'enrolment', language: 'en' } };
    expect((await runAction(context('visitor', null, body, true))).status).toBe(403);
    expect((await runAction(context('student', 'iese', body, true))).status).toBe(403);
    expect(callUniTool).not.toHaveBeenCalled();

    expect((await runAction(context('student', 'demo', body, true))).status).toBe(200);
    expect(callUniTool).toHaveBeenCalledTimes(1);
  });

  it('tools the university does not offer are refused', async () => {
    const response = await runAction(context('student', 'demo', { tool: 'delete_everything', values: {} }, true));
    expect(response.status).toBe(400);
    expect(callUniTool).not.toHaveBeenCalled();
  });

  it('a procedure picked from the actions panel is also only prepared', async () => {
    const response = await chat(context('student', 'demo', { question: 'Request a certificate', tool: 'request_certificate' }, true));
    const answer = await response.json();
    expect(answer.action?.tool).toBe('request_certificate');
    expect(callUniTool).not.toHaveBeenCalled();
  });

  it('people outside the university cannot pick its procedures', async () => {
    for (const [role, uni] of [['visitor', null], ['student', 'iese']] as const) {
      const answer = await (await chat(context(role, uni, { question: 'Upcoming deadlines', tool: 'get_deadlines' }, true))).json();
      expect(answer.info).toBeUndefined();
      expect(answer.action).toBeUndefined();
    }
    expect(callUniTool).not.toHaveBeenCalled();
  });

  it('"what can you do?" names both the stories and the university procedures', async () => {
    const member = await (await chat(context('student', 'demo', { question: 'What can you do?' }, true))).json();
    expect(member.answer).toContain('Request a certificate');
    expect(member.answer).toContain('stories');

    const visitor = await (await chat(context('visitor', 'demo', { question: '¿Qué puedes hacer?' }, true))).json();
    expect(visitor.answer).not.toContain('Request a certificate');
    expect(visitor.answer).toContain('historias');
    expect(callUniTool).not.toHaveBeenCalled();
  });
});
