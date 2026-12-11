import prologue from '@content/story/prologue.ink';
import { StoryRunner } from './runner';

/** Compiled story files. A scene is found by its knot name across all of them. */
export const STORIES: Readonly<Record<string, string>> = { prologue };

const knotIndex = new Map<string, string>();
function index(): Map<string, string> {
  if (!knotIndex.size)
    for (const [file, json] of Object.entries(STORIES))
      for (const k of new StoryRunner(json).knots()) knotIndex.set(k, file);
  return knotIndex;
}

export function hasScene(knot: string): boolean {
  return index().has(knot);
}

/** A fresh runner for the story file that contains `knot`. */
export function runnerFor(knot: string): StoryRunner {
  const file = index().get(knot);
  if (!file) throw new Error(`no story contains scene "${knot}"`);
  return new StoryRunner(STORIES[file]!);
}
