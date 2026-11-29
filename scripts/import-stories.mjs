// Imports the answers exported from the contribution form (Excel) into packages/data/local/stories.json.
// That folder is ignored by git: real student answers never go to the public repository.
//
//   npm run import:stories                       (reads "Contribute Questions_MBA Buddy.xlsx")
//   npm run import:stories -- "other file.xlsx"
//
// Expected columns: Timestamp, Pillar, Question, Answer (any other column, such as Section, is ignored on purpose).
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSheet } from 'read-excel-file/node';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const input = process.argv[2] ?? join(root, 'Contribute Questions_MBA Buddy.xlsx');
const output = join(root, 'packages/data/local/stories.json');

// How many of the most recent answers stay in the review queue, to show moderation in the demo
const PENDING = 3;
const UNIVERSITY = 'iese';

// ── Rules to place each answer (moderators can change all of it later) ─────────────────

function topicFor(pillar, question) {
  const p = pillar.toLowerCase();
  if (p.includes('career')) return 'career';
  if (p.includes('academic')) return 'academic';
  if (p.includes('social')) return 'social';
  if (p.includes('housing')) return 'housing';
  if (/neighbou?rhood|live in|rental|rent\b|flat|accommodation|landlord|before arriving/i.test(question)) return 'housing';
  return 'city';
}

// Mentions of the school's own clubs, events, communities or people stay for its members
const insiderWords = /\bIESE\b|\bBOW\b|multi ?culti|WA community|whatsapp|cohort|professors?/i;
const visibilityFor = (answer) => (insiderWords.test(answer) ? 'university' : 'public');

const offensiveWords = /\b(idiot|stupid|hate|imbecil|estupido)\b/i;
function rulesCheck(text, visibility) {
  const personal =
    /\b[A-ZÁÉÍÓÚ][a-záéíóúñ]+ [A-Z]\./.test(text) ? 'a person’s name'
    : /\S+@\S+\.\S+/.test(text) ? 'an email address'
    : /\+?\d[\d\s]{7,}\d/.test(text) ? 'a phone number'
    : false;
  return {
    offensive: offensiveWords.test(text),
    personalData: personal,
    relevant: text.trim().length >= 25,
    suggestedVisibility: visibility,
    checkedBy: 'rules',
  };
}

const slug = (text) =>
  text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

const day = (value) => (value instanceof Date ? value.toISOString() : String(value ?? '')).slice(0, 10);

// ── Read, map, write ────────────────────────────────────────────────────────────────────

const [header, ...rows] = await readSheet(input);
const col = (name) => header.findIndex((h) => String(h).trim().toLowerCase() === name);
const at = { timestamp: col('timestamp'), pillar: col('pillar'), question: col('question'), answer: col('answer') };
for (const [name, index] of Object.entries(at)) {
  if (index === -1) throw new Error(`Column "${name}" not found. Columns: ${header.join(', ')}`);
}

const answers = rows
  .map((r) => ({
    timestamp: r[at.timestamp],
    pillar: String(r[at.pillar] ?? '').trim(),
    question: String(r[at.question] ?? '').trim(),
    answer: String(r[at.answer] ?? '').trim(),
  }))
  .filter((a) => a.question && a.answer)
  .sort((a, b) => String(day(a.timestamp)).localeCompare(day(b.timestamp)) || String(a.timestamp).localeCompare(String(b.timestamp)));

const questions = new Map();
const stories = answers.map((a, i) => {
  const topicId = topicFor(a.pillar, a.question);
  const questionId = `q-${slug(a.question)}`;
  if (!questions.has(questionId)) questions.set(questionId, { id: questionId, topicId, text: a.question });
  const visibility = visibilityFor(a.answer);
  return {
    id: `r${i + 1}`,
    universityId: UNIVERSITY,
    topicId,
    questionId,
    text: a.answer,
    language: 'en',
    authorType: 'student',
    visibility,
    status: i >= answers.length - PENDING ? 'pending' : 'approved',
    aiCheck: rulesCheck(a.answer, visibility),
    submittedAt: day(a.timestamp),
  };
});

await mkdir(dirname(output), { recursive: true });
await writeFile(
  output,
  JSON.stringify({ source: basename(input), importedAt: new Date().toISOString(), questions: [...questions.values()], stories }, null, 2) + '\n',
);

const count = (key, value) => stories.filter((s) => s[key] === value).length;
console.log(`Imported ${stories.length} answers from "${basename(input)}" → packages/data/local/stories.json (ignored by git)`);
console.log(`  approved ${count('status', 'approved')} · pending ${count('status', 'pending')} · public ${count('visibility', 'public')} · university-only ${count('visibility', 'university')}`);
console.log(`  topics: ${[...new Set(stories.map((s) => s.topicId))].map((t) => `${t} ${count('topicId', t)}`).join(' · ')}`);
