# UniBuddy (MBA Buddy): notes for coding agents

A university-agnostic assistant: verified students and alumni share their experience, and any student gets
answers in their own language. This repo is the clickable prototype (no database yet). Values that shape
every decision: dignity, respect, access, inclusion.

## Non-negotiable rules

1. **The repository is public. Real student answers never go into git.** The contribution-form exports
   (`*.xlsx`, `*.csv`) and `packages/data/local/` are gitignored; never commit, quote or copy them into code,
   tests, fixtures or docs. Tests must pass with and without `packages/data/local/stories.json`.
2. **Access is decided on the server, before anything reaches the AI model.** Every story that leaves the
   server goes through `visibleStories` / `canSeeStory` in `packages/data/src/access.ts`. Never send
   university-only content to a visitor or to a member of another university, not even "just to summarise".
   The browser never sends roles or stories; the session (cookies today, SSO later) decides.
3. **Nothing is published without a person.** New stories are always `pending`. Jev (or the fallback
   rules) only labels them; a moderator approves; approved stories reach the chat only through a release
   (manual or scheduled), never continuously.
4. **University procedures that change something are only prepared, never run, until the student
   confirms.** `planAction` returns a pre-filled form for write tools; only `/api/uni-action` calls them.
   Read-only tools (e.g. deadlines) may run straight away.
5. **The AI model answers only from the stories it was given**, in the language of the question, and says
   when it does not know. No invented facts, no general knowledge passed off as student experience.
6. **Keys only in `apps/web/.env`** (`OPENAI_API_KEY`, `JEV_API_KEY`), never in code or commits. Everything
   must keep working without keys (rule-based fallbacks).
7. **Inclusive, plain language** in the UI and in prompts. Any language in, same language out.

## Map

```
apps/web/          Student app (Astro SSR + React islands), port 4321
  src/pages/       Screens: chat, contribute, moderate, releases, sign-in
  src/pages/api/   chat.ts (entry for every question), contribute.ts, moderate.ts, releases.ts, uni-action.ts
  src/lib/         answer.ts (find + rank stories, optional model), triage.ts + jev.ts (labels new stories),
                   uni-actions.ts + uni-connectors.ts (MCP client for connected universities), session.ts
apps/demo-uni/     Fictional "Demo University" (port 4322): portal, WebMCP and an MCP server at /mcp,
                   all sharing src/lib/procedures.ts
packages/data/     Types, catalog (universities, topics, questions), stories + releases, access rules
packages/ui/       Design tokens (IESE reds) and shared CSS
scripts/           import-stories.mjs: Excel export → packages/data/local/stories.json (gitignored)
```

The chat has two sources, shown to the person as two panels ("Questions" and "<University> actions"):
student stories (the catalogue of answered questions) and the procedures the university publishes on its
MCP server. Procedures are listed live with `tools/list`: a new university needs no code, only its MCP URL in
`connectorUrl`. `readOnlyHint` decides whether a tool runs straight away or waits for confirmation.

Flow of a question: `Chat.tsx` → `/api/chat` → session → (member of an MCP university: `planAction`) →
otherwise `answerQuestion` → `visibleStories` → optional model.

## Working here

- `npm install` once at the root (npm workspaces). `npm run dev` + `npm run dev:uni` in two terminals.
- Before calling a change done: `npm test` and `npm run check`. CI (`.github/workflows/check.yml`) runs
  both plus the build, and fails if real data is tracked.
- Tests live in `tests/` (Vitest). They guard the rules above; add one when you touch access, moderation,
  releases or procedures.
- Prototype state lives in server memory: restarting the dev servers resets it.
- Keep code comments and UI text in English; the person who owns the project prefers explanations in Spanish.
- Small, focused commits with a plain-English message saying what changed for the user.
