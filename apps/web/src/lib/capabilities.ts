// "What can you do?": the assistant explains its two sources, for THIS person and university.
// Generic on purpose: the procedures come from the university's own MCP server (tools/list), so a new
// university with an MCP server needs no code here, and one without it simply has no procedures.
import { answeredQuestions, getTopic, getUniversity, isMember, type Session } from '@unibuddy/data';
import type { UniTool } from './uni-connectors';

const asksWhatYouCanDo = /what can you do|what do you do|how does this work|how can you help|^help\b|que puedes hacer|que sabes hacer|en que me puedes ayudar|como funciona|^ayuda\b/;
const spanish = /\b(que|como|puedes|ayuda|ayudar|sabes|funciona)\b/;

const normalise = (text: string) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

export const isCapabilityQuestion = (question: string) => asksWhatYouCanDo.test(normalise(question));

export function describeCapabilities(question: string, session: Session, tools: UniTool[]): string {
  const es = spanish.test(normalise(question));
  const uni = getUniversity(session.universityId);
  const answered = answeredQuestions(session);
  const stories = answered.reduce((n, q) => n + q.count, 0);
  const topicNames = [...new Set(answered.map((q) => getTopic(q.topicId)?.label.toLowerCase()).filter(Boolean))].join(', ');

  const lines: string[] = [es ? 'Puedo ayudarte de dos formas:' : 'I can help in two ways:'];

  lines.push(
    es
      ? `• Responder con lo que han contado otros estudiantes y alumni (${stories} historias sobre ${topicNames}). Las tienes en "Questions".`
      : `• Answer with what fellow students and alumni shared (${stories} stories about ${topicNames}). Browse them in "Questions".`,
  );

  if (tools.length > 0 && uni) {
    const names = tools.map((t) => t.title).join(', ');
    lines.push(
      es
        ? `• Hacer trámites con ${uni.name}: ${names}. Siempre confirmas antes de que se envíe nada.`
        : `• Do procedures with ${uni.name}: ${names}. You always confirm before anything is sent.`,
    );
  } else if (!isMember(session) && uni) {
    lines.push(
      es
        ? `• Si inicias sesión con ${uni.shortName}, verás también las historias que solo se comparten entre sus estudiantes.`
        : `• If you sign in with ${uni.shortName}, you also see the stories shared only among its students.`,
    );
  }

  return lines.join('\n');
}
