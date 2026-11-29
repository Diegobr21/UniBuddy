// Small fakes for calling Astro API routes directly in tests.
import type { Role, Story } from '@unibuddy/data';

export function context(role: Role, universityId: string | null, body: Record<string, string> | object = {}, asJson = false) {
  const values: Record<string, string | undefined> = { ub_role: role, ub_uni: universityId ?? undefined };
  const cookies = { get: (name: string) => (values[name] ? { value: values[name] } : undefined) };

  let request: Request;
  if (asJson) {
    request = new Request('http://test/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } else {
    const form = new FormData();
    for (const [k, v] of Object.entries(body)) form.set(k, String(v));
    request = new Request('http://test/api', { method: 'POST', body: form });
  }

  const redirect = (location: string, status = 302) => new Response(null, { status, headers: { location } });
  // Only the parts of the Astro context the routes use
  return { request, cookies, redirect } as never;
}

/** A university-only story written for the tests, with text no real answer will ever contain. */
export function secretStory(id: string, universityId: string, overrides: Partial<Story> = {}): Story {
  return {
    id,
    universityId,
    topicId: 'housing',
    questionId: 'housing-areas',
    text: `Zanzibar quokka flat tip ${id}: only for members of this university.`,
    language: 'en',
    authorType: 'student',
    visibility: 'university',
    status: 'approved',
    aiCheck: { offensive: false, personalData: false, relevant: true, suggestedVisibility: 'university' },
    submittedAt: '2026-11-01',
    ...overrides,
  };
}
