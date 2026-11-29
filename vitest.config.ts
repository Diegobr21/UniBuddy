import { defineConfig } from 'vitest/config';

// Tests for the platform's critical rules (see CLAUDE.md). Each file gets its own copy of the in-memory data.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Never call real AI services from tests: everything runs on the rule-based fallbacks
    env: { OPENAI_API_KEY: '', JEV_API_KEY: '' },
  },
});
