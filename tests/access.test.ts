// Rule 2 in CLAUDE.md: the server decides who sees what, before anything reaches the AI model.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { answeredQuestions, canSeeStory, hiddenStories, liveRelease, stories, visibleStories, type Session } from '@unibuddy/data';
import { answerQuestion } from '../apps/web/src/lib/answer';
import { secretStory } from './helpers';

const visitor: Session = { role: 'visitor', universityId: null };
const visitorAtIese: Session = { role: 'visitor', universityId: 'iese' };
const ieseStudent: Session = { role: 'student', universityId: 'iese' };
const demoStudent: Session = { role: 'student', universityId: 'demo' };
const admin: Session = { role: 'admin', universityId: 'iese' };

const secret = secretStory('t-secret', 'iese');
const pending = secretStory('t-pending', 'iese', { visibility: 'public', status: 'pending' });
const rejected = secretStory('t-rejected', 'iese', { visibility: 'public', status: 'rejected' });
const notReleased = secretStory('t-unreleased', 'iese', { visibility: 'public' });

beforeAll(() => {
  stories.push(secret, pending, rejected, notReleased);
  // In the live release: the secret story (and the pending/rejected ones, to prove status still wins)
  liveRelease().storyIds.push(secret.id, pending.id, rejected.id);
});

describe('who sees which story', () => {
  it('visitors only ever see public, approved, published stories', () => {
    for (const session of [visitor, visitorAtIese]) {
      for (const s of visibleStories(session)) {
        expect(s.visibility).toBe('public');
        expect(s.status).toBe('approved');
        expect(liveRelease().storyIds).toContain(s.id);
      }
      expect(visibleStories(session).map((s) => s.id)).not.toContain(secret.id);
    }
  });

  it('members of another university never see university-only stories', () => {
    expect(canSeeStory(demoStudent, secret)).toBe(false);
    expect(visibleStories(demoStudent).some((s) => s.visibility === 'university' && s.universityId !== 'demo')).toBe(false);
  });

  it('members of the same university do see them', () => {
    expect(visibleStories(ieseStudent).map((s) => s.id)).toContain(secret.id);
  });

  it('pending and rejected stories are invisible to everyone, admins included', () => {
    for (const session of [visitor, ieseStudent, admin]) {
      const ids = visibleStories(session).map((s) => s.id);
      expect(ids).not.toContain(pending.id);
      expect(ids).not.toContain(rejected.id);
    }
  });

  it('approved stories wait for a release before reaching the chat', () => {
    expect(visibleStories(ieseStudent).map((s) => s.id)).not.toContain(notReleased.id);
  });

  it('hidden stories are counted for visitors, never shown', () => {
    expect(hiddenStories(visitorAtIese, 'iese').map((s) => s.id)).toContain(secret.id);
  });
});

describe('suggested questions', () => {
  it('only come from stories the person may read', () => {
    for (const session of [visitor, visitorAtIese, ieseStudent, demoStudent]) {
      const readable = visibleStories(session);
      for (const q of answeredQuestions(session)) {
        expect(q.count).toBe(readable.filter((s) => s.questionId === q.id).length);
        expect(q.count).toBeGreaterThan(0);
      }
    }
  });
});

describe('what the chat answers', () => {
  it('a visitor asking exactly about a university-only story gets no word of it', async () => {
    const answer = await answerQuestion('Zanzibar quokka flat tip', visitorAtIese, {});
    expect(answer.answer).not.toContain('Zanzibar');
    expect(answer.sources.every((s) => s.visibility === 'public')).toBe(true);
    expect(answer.hiddenCount).toBeGreaterThan(0);
    const readable = new Set(answeredQuestions(visitorAtIese).map((q) => q.text));
    expect((answer.related ?? []).every((q) => readable.has(q))).toBe(true);
    expect(JSON.stringify(answer)).not.toContain('Zanzibar');
  });

  it('a member of that university gets it', async () => {
    const answer = await answerQuestion('Zanzibar quokka flat tip', ieseStudent, {});
    expect(answer.answer).toContain('Zanzibar');
  });

  describe('with an AI model', () => {
    afterEach(() => vi.unstubAllGlobals());

    const fakeModel = () => {
      const sent: string[] = [];
      vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
        sent.push(JSON.parse(String(init.body)).instructions);
        return Response.json({ output: [{ type: 'message', content: [{ type: 'output_text', text: 'Summary.' }] }] });
      }));
      return sent;
    };

    it('the model never receives stories the person may not read', async () => {
      const sent = fakeModel();
      const answer = await answerQuestion('Zanzibar quokka flat tip neighbourhood', visitorAtIese, { OPENAI_API_KEY: 'test' });
      expect(sent).toHaveLength(1);
      expect(sent[0]).toContain('STORIES:');
      expect(sent[0]).not.toContain('Zanzibar');
      expect(answer.sources.every((s) => s.visibility === 'public')).toBe(true);
    });

    it('a member gets a summary built from up to 8 stories, all listed below it', async () => {
      const sent = fakeModel();
      const answer = await answerQuestion('Zanzibar quokka flat tip', ieseStudent, { OPENAI_API_KEY: 'test' });
      expect(answer.usedModel).toBe(true);
      expect(answer.answer).toBe('Summary.');
      expect(sent.join('')).toContain('Zanzibar');
      expect(answer.sources.length).toBeLessThanOrEqual(8);
      expect(answer.quoted ?? 0).toBe(0);
    });
  });
});
