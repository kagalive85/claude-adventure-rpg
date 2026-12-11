import type { StageDef } from '../data/battleSchemas';
import type { BattleSetup, BattleSetupUnit } from './types';

/** A party member placement chosen on the prep screen. */
export interface Placement {
  hero: string;
  lane: number;
  row: number;
}

/**
 * Build a battle setup from a stage (enemies_spec.md §4 levels). Prologue parties are fixed by the
 * story; `formation` lets the player move them between cells when the stage allows it.
 */
export function setupFromStage(
  stage: StageDef,
  seed: string,
  formation?: readonly Placement[],
): BattleSetup {
  const allies: BattleSetupUnit[] = stage.party.map((p) => {
    const moved = stage.formation ? formation?.find((f) => f.hero === p.hero) : undefined;
    return {
      id: p.hero,
      level: p.level,
      stars: 1,
      lane: moved?.lane ?? p.cell[0],
      row: moved?.row ?? p.cell[1],
    };
  });
  const cells = new Set(allies.map((a) => `${a.lane},${a.row}`));
  if (cells.size !== allies.length) throw new Error('two heroes share a cell');
  return {
    stageId: stage.id,
    seed,
    allies,
    waves: stage.waves.map((w) =>
      w.enemies.map((e) => ({
        id: e.enemy,
        level: e.level ?? stage.level,
        lane: e.cell[0],
        row: e.cell[1],
        ...(e.ink ? { element: e.ink } : {}),
      })),
    ),
    boss: stage.boss,
    parTime: stage.parTime,
  };
}
