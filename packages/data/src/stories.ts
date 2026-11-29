import { localData } from './local';
import type { Release, Story } from './types';

// SAMPLE CONTENT ONLY: written for the prototype, not real student testimonies.
// With `npm run import:stories` the real answers replace the IESE samples (see local.ts).

const ok = (suggestedVisibility: Story['visibility']) => ({
  offensive: false,
  personalData: false as const,
  relevant: true,
  suggestedVisibility,
});

const sampleStories: Story[] = [
  // Approved and published
  {
    id: 's1',
    universityId: 'iese',
    topicId: 'housing',
    questionId: 'housing-wish',
    text: 'Book a short temporary stay for your first weeks and visit flats in person before signing anything. Photos online can be misleading.',
    language: 'en',
    authorType: 'alumnus',
    visibility: 'public',
    status: 'approved',
    aiCheck: ok('public'),
    submittedAt: '2026-11-02',
  },
  {
    id: 's2',
    universityId: 'iese',
    topicId: 'housing',
    questionId: 'housing-areas',
    text: 'Ask second-years in your section about rooms they are leaving. Several of us found our flats that way before they were ever advertised.',
    language: 'en',
    authorType: 'student',
    visibility: 'university',
    status: 'approved',
    aiCheck: ok('university'),
    submittedAt: '2026-11-05',
  },
  {
    id: 's3',
    universityId: 'iese',
    topicId: 'immigration',
    questionId: 'immigration-tie',
    text: 'Pide la cita para la TIE en cuanto llegues: las fechas se llenan rápido y sin TIE cuesta abrir una cuenta bancaria.',
    language: 'es',
    authorType: 'student',
    visibility: 'public',
    status: 'approved',
    aiCheck: ok('public'),
    submittedAt: '2026-11-06',
  },
  {
    id: 's4',
    universityId: 'iese',
    topicId: 'career',
    questionId: 'career-start',
    text: 'Start networking for summer internships in your first term. By the time recruiting officially opens, many conversations have already happened.',
    language: 'en',
    authorType: 'alumnus',
    visibility: 'public',
    status: 'approved',
    aiCheck: ok('public'),
    submittedAt: '2026-11-08',
  },
  {
    id: 's5',
    universityId: 'iese',
    topicId: 'career',
    questionId: 'career-mistake',
    text: 'The careers team offers mock interviews that fill up quickly. Book them as soon as the calendar opens, not the week before your interviews.',
    language: 'en',
    authorType: 'student',
    visibility: 'university',
    status: 'approved',
    aiCheck: ok('university'),
    submittedAt: '2026-11-10',
  },
  {
    id: 's6',
    universityId: 'iese',
    topicId: 'academic',
    questionId: 'academic-first-term',
    text: 'Split case preparation with your study group from week one. Trying to read every case alone is the fastest way to burn out.',
    language: 'en',
    authorType: 'alumnus',
    visibility: 'public',
    status: 'approved',
    aiCheck: ok('public'),
    submittedAt: '2026-11-12',
  },
  {
    id: 's7',
    universityId: 'iese',
    topicId: 'city',
    questionId: 'city-first-week',
    text: 'Get your empadronamiento done early: you need it for the TIE and for some local services.',
    language: 'en',
    authorType: 'student',
    visibility: 'public',
    status: 'approved',
    aiCheck: ok('public'),
    submittedAt: '2026-11-14',
  },
  {
    id: 's8',
    universityId: 'demo',
    topicId: 'academic',
    questionId: 'academic-first-term',
    text: 'You can request your enrolment certificate online in the student portal; it arrives by email within a day.',
    language: 'en',
    authorType: 'student',
    visibility: 'public',
    status: 'approved',
    aiCheck: ok('public'),
    submittedAt: '2026-11-15',
  },

  // Waiting in the review queue
  {
    id: 'p1',
    universityId: 'iese',
    topicId: 'housing',
    questionId: 'housing-wish',
    text: 'Book a short stay first and visit flats in person before signing. A second-year in my section, Laura M., passed me her room, so ask around early.',
    language: 'en',
    authorType: 'student',
    visibility: 'university',
    status: 'pending',
    aiCheck: { offensive: false, personalData: "a classmate's name", relevant: true, suggestedVisibility: 'university' },
    submittedAt: '2026-11-21',
  },
  {
    id: 'p2',
    universityId: 'iese',
    topicId: 'career',
    questionId: 'career-start',
    text: 'Start networking for summer internships in your first term, not after the winter break. Coffee chats with alumni were the most useful thing I did.',
    language: 'en',
    authorType: 'alumnus',
    visibility: 'public',
    status: 'pending',
    aiCheck: ok('public'),
    submittedAt: '2026-11-20',
  },
  {
    id: 'p3',
    universityId: 'iese',
    topicId: 'immigration',
    questionId: 'immigration-tie',
    text: 'Pide la cita para la TIE en cuanto llegues, las fechas se llenan rápido. Lleva copias de todo.',
    language: 'es',
    authorType: 'student',
    visibility: 'public',
    status: 'pending',
    aiCheck: ok('public'),
    submittedAt: '2026-11-19',
  },
];

// The demo Demo University story is fictional on purpose, so it stays even with real data
const demoUniversityStories = sampleStories.filter((s) => s.universityId === 'demo');

export const stories: Story[] = localData
  ? [...localData.stories.map((s) => ({ ...s })), ...demoUniversityStories]
  : sampleStories;

// Release dates relative to today: the live version came out last Monday, the next one is next Monday
const monday = (weeksFromThisWeek: number) => {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7 * weeksFromThisWeek);
  return d.toISOString().slice(0, 10);
};
const release = (weeks: number, status: Release['status'], storyIds: string[]): Release => ({
  version: `v${monday(weeks).replaceAll('-', '.')}`,
  status,
  date: monday(weeks),
  storyIds,
});

const approved = stories.filter((s) => s.status === 'approved').map((s) => s.id);

export const releases: Release[] = [
  release(1, 'next', []),
  release(0, 'live', approved),
  // The previous version had about two thirds of today's stories, so a rollback visibly changes answers
  release(-1, 'previous', approved.slice(0, Math.ceil((approved.length * 2) / 3))),
];

export const liveRelease = () => releases.find((r) => r.status === 'live')!;
export const getStory = (id: string) => stories.find((s) => s.id === id);
