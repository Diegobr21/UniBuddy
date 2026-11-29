/// <reference types="vite/client" />
// Real student answers, imported from the contribution form with `npm run import:stories`.
// They live in packages/data/local/, which git ignores: the public repository only has sample data.
// When the file is missing (a fresh clone, a deploy), the apps fall back to the sample stories.
import type { Question, Story } from './types';

export interface LocalData {
  source: string;
  importedAt: string;
  questions: Question[];
  stories: Story[];
}

const files = import.meta.glob<LocalData>('../local/stories.json', { eager: true, import: 'default' });

export const localData: LocalData | null = Object.values(files)[0] ?? null;
