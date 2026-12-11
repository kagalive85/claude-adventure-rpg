import { Compiler } from 'inkjs/full';
import type { Plugin } from 'vite';

/**
 * Compiles `.ink` story files to ink JSON at build time (narrative_systems_spec.md §2, D-25).
 * This module runs in Node only (Vite config, tools, tests): the game ships the compiled JSON and
 * the engine-only inkjs runtime, never the compiler. Compile errors fail the build with ink's own messages.
 */
export function compileInk(source: string, file = 'story.ink'): string {
  const compiler = new Compiler(source);
  let json: string | void;
  try {
    json = compiler.Compile().ToJson();
  } catch (e) {
    const errs = compiler.errors.length ? compiler.errors.join('\n') : String(e);
    throw new Error(`ink compile failed in ${file}:\n${errs}`, { cause: e });
  }
  if (compiler.errors.length)
    throw new Error(`ink compile failed in ${file}:\n${compiler.errors.join('\n')}`);
  if (!json) throw new Error(`ink compile produced no output for ${file}`);
  return json;
}

export function inkPlugin(): Plugin {
  return {
    name: 'ink',
    transform(code, id) {
      if (!id.endsWith('.ink')) return null;
      const json = compileInk(code, id);
      return { code: `export default ${JSON.stringify(json)};`, map: null };
    },
  };
}
