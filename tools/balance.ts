/**
 * Balance harness (technical_architecture.md §8.5): runs many seeded headless battles per stage.
 * Usage: npx tsx tools/balance.ts [runs=200]
 * Reports win rates with Auto (AI casts Ults) and with no Ults at all, plus star rates.
 */
import { content } from '../src/data/registry';
import { runHeadless } from '../src/sim/replay';
import { setupFromStage } from '../src/sim/setup';

const runs = Number(process.argv[2] ?? 200);
const c = content();
const rows: string[] = [];
for (const stage of c.stageList) {
  for (const mode of ['auto', 'noUlt'] as const) {
    let wins = 0,
      ticks = 0,
      s2 = 0,
      s3 = 0;
    for (let i = 0; i < runs; i++) {
      const r = runHeadless(setupFromStage(stage, `bal${i}`), c, { auto: mode === 'auto' });
      if (r.result === 'victory') {
        wins++;
        ticks += r.ticks;
        if (r.stars[1]) s2++;
        if (r.stars[2]) s3++;
      }
    }
    const tps = c.combat.ticksPerSecond;
    rows.push(
      `${stage.id.padEnd(4)} ${mode.padEnd(6)} win ${((wins / runs) * 100).toFixed(0).padStart(3)}%  ` +
        `avg ${(wins ? ticks / wins / tps : 0).toFixed(1).padStart(5)}s  noFall ${((s2 / runs) * 100).toFixed(0)}%  par ${((s3 / runs) * 100).toFixed(0)}%`,
    );
  }
}
console.log(rows.join('\n'));
