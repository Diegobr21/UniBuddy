// Rule 3 in CLAUDE.md: nothing reaches the chat without a person (moderator) and a release.
import { describe, expect, it } from 'vitest';
import { releases, stories, visibleStories, type Session } from '@unibuddy/data';
import { POST as contribute } from '../apps/web/src/pages/api/contribute';
import { POST as moderate } from '../apps/web/src/pages/api/moderate';
import { POST as publish } from '../apps/web/src/pages/api/releases';
import { triageWithRules } from '../apps/web/src/lib/triage';
import { context } from './helpers';

const student: Session = { role: 'student', universityId: 'iese' };
const goodStory = {
  topic: 'housing',
  question: 'other',
  ownQuestion: 'How do I find a flat near campus?',
  text: 'Walk around the neighbourhood and look for "se alquila" signs on balconies: many owners never advertise online.',
  visibility: 'public',
};

const newest = () => stories.at(-1)!;

describe('from contribution to the chat', () => {
  it('a new story always starts pending, however good it is', async () => {
    await contribute(context('student', 'iese', goodStory));
    expect(newest().text).toBe(goodStory.text);
    expect(newest().status).toBe('pending');
    expect(visibleStories(student).map((s) => s.id)).not.toContain(newest().id);
  });

  it('visitors cannot contribute', async () => {
    const before = stories.length;
    await contribute(context('visitor', null, goodStory));
    expect(stories.length).toBe(before);
  });

  it('stories under 10 characters are refused', async () => {
    const before = stories.length;
    await contribute(context('student', 'iese', { ...goodStory, text: 'Too short' }));
    expect(stories.length).toBe(before);
  });

  it('a student cannot approve, only a moderator', async () => {
    await contribute(context('student', 'iese', goodStory));
    const story = newest();

    await moderate(context('student', 'iese', { id: story.id, decision: 'approve', visibility: 'public' }));
    expect(story.status).toBe('pending');

    await moderate(context('moderator', 'iese', { id: story.id, decision: 'approve', visibility: 'public' }));
    expect(story.status).toBe('approved');
  });

  it('approved stories reach the chat only after a release is published', async () => {
    await contribute(context('student', 'iese', goodStory));
    const story = newest();
    await moderate(context('moderator', 'iese', { id: story.id, decision: 'approve', visibility: 'public' }));

    expect(visibleStories(student).map((s) => s.id)).not.toContain(story.id);
    expect(releases.find((r) => r.status === 'next')?.storyIds).toContain(story.id);

    await publish(context('student', 'iese', { action: 'publish' }));
    expect(visibleStories(student).map((s) => s.id)).not.toContain(story.id);

    await publish(context('admin', 'iese', { action: 'publish' }));
    expect(visibleStories(student).map((s) => s.id)).toContain(story.id);
  });

  it('a moderator of another university cannot approve it', async () => {
    await contribute(context('student', 'iese', goodStory));
    const story = newest();
    await moderate(context('moderator', 'demo', { id: story.id, decision: 'approve', visibility: 'public' }));
    expect(story.status).toBe('pending');
  });
});

describe('first check without Jev (rules)', () => {
  const check = (text: string) => triageWithRules({ text, question: 'Q', topicId: 'housing', chosenVisibility: 'public' });

  it('flags names, emails and phone numbers for the moderator', () => {
    expect(check('A second-year, Laura M., passed me her room.').personalData).not.toBe(false);
    expect(check('Write to someone@example.com for rooms.').personalData).not.toBe(false);
    expect(check('Call +34 600 123 456 to visit the flat.').personalData).not.toBe(false);
  });

  it('flags insults', () => {
    expect(check('The landlord is an idiot, avoid him.').offensive).toBe(true);
  });

  it('never makes a story more public than its author chose', () => {
    expect(triageWithRules({ text: 'Some useful advice about flats here.', question: 'Q', topicId: 'housing', chosenVisibility: 'university' }).suggestedVisibility).toBe('university');
  });
});
