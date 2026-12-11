import { SAVE_VERSION, SaveDataSchema, type SaveData } from './schema';

export class SaveFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SaveFormatError';
  }
}

/**
 * Ordered migrations: key = version migrated FROM. Each returns data at version key+1.
 * Every bump of SAVE_VERSION must add an entry and a test (technical_architecture.md §6).
 */
export type Migration = (data: Record<string, unknown>) => Record<string, unknown>;
export const MIGRATIONS: Readonly<Record<number, Migration>> = {
  /**
   * v1 → v2 (M4): story progress. v1 tales started in the Scriptorium, so they keep it open
   * (flag `scriptorium`) rather than being sent back through the Prologue scenes.
   */
  1: (d) => {
    const progress = (d.progress ?? {}) as Record<string, unknown>;
    const flags = Array.isArray(progress.flags) ? (progress.flags as string[]) : [];
    return {
      ...d,
      version: 2,
      progress: {
        ...progress,
        flags: flags.includes('scriptorium') ? flags : [...flags, 'scriptorium'],
        seenScenes: [],
        seenLines: [],
        pendingAffinity: {},
      },
    };
  },
};

export function migrate(
  raw: unknown,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  target: number = SAVE_VERSION,
): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw new SaveFormatError('save is not an object');
  let data = raw as Record<string, unknown>;
  const v0 = data.version;
  if (typeof v0 !== 'number' || !Number.isInteger(v0) || v0 < 1)
    throw new SaveFormatError('save has no valid version');
  let version: number = v0;
  if (version > target)
    throw new SaveFormatError(`save is from a newer version of the game (v${version})`);
  while (version < target) {
    const step = migrations[version];
    if (!step) throw new SaveFormatError(`no migration from save v${version}`);
    data = step(structuredClone(data));
    if (data.version !== version + 1)
      throw new SaveFormatError(`migration from v${version} did not produce v${version + 1}`);
    version += 1;
  }
  return data;
}

/** Migrate then validate. Throws SaveFormatError with a readable reason. */
export function parseSave(raw: unknown): SaveData {
  const migrated = migrate(raw);
  const res = SaveDataSchema.safeParse(migrated);
  if (!res.success) {
    const first = res.error.issues[0];
    throw new SaveFormatError(
      `save data is invalid at ${first?.path.join('.') || '(root)'}: ${first?.message ?? 'unknown'}`,
    );
  }
  return res.data;
}
