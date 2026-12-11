import { useEffect, useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import { content } from '../../data/registry';
import { Button } from '../components/Button';
import { useServices, useSignal } from '../hooks';
import { InkBadge, RoleBadge } from '../components/Badges';

/** Stage prep (ui_ux_spec.md §4): formation grid, enemy preview, start. */
export function PrepScreen() {
  const { game } = useServices();
  const stageId = useSignal(game.stageId);
  const formation = useSignal(game.formation);
  const [selected, setSelected] = useState<string | null>(null);
  const c = content();
  const stage = stageId ? c.stages.get(stageId) : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') game.startBattle();
      const n = Number(e.key);
      if (n >= 1 && n <= formation.length) setSelected(formation[n - 1]!.hero);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [formation, game]);

  if (!stage) return null;
  const at = (lane: number, row: number) => formation.find((p) => p.lane === lane && p.row === row);
  const clickCell = (lane: number, row: number) => {
    if (!stage.formation) return;
    const here = at(lane, row);
    if (selected) {
      game.placeHero(selected, lane, row);
      setSelected(null);
    } else if (here) setSelected(here.hero);
  };

  return (
    <main class="prep-screen">
      <section class="panel prep-card" data-testid="prep">
        <h2>{t('prep.title', { name: `${stage.id} · ${stage.name}` })}</h2>
        <div class="prep-grid">
          <div>
            <h3>{t('prep.formation')}</h3>
            <p class="muted small">
              {stage.formation ? t('prep.formationHelp') : t('prep.formationLocked')}
            </p>
            <div class="formation" role="grid" aria-label={t('prep.formation')}>
              <div class="formation-head">
                <span>{t('prep.backRow')}</span>
                <span>{t('prep.front')}</span>
              </div>
              {[0, 1, 2].map((lane) => (
                <div class="formation-row" role="row" key={lane}>
                  {[1, 0].map((row) => {
                    const p = at(lane, row);
                    const h = p ? c.heroes.get(p.hero) : undefined;
                    return (
                      <button
                        type="button"
                        role="gridcell"
                        key={row}
                        data-testid={`cell-${lane}-${row}`}
                        class={`cell${p ? ' filled' : ''}${p && selected === p.hero ? ' selected' : ''}${stage.formation ? '' : ' locked'}`}
                        onClick={() => clickCell(lane, row)}
                      >
                        {h ? (
                          <>
                            <InkBadge ink={h.ink} />
                            <span>{h.name.replace(/^(Sir|Dame|Captain) /, '').split(' ')[0]}</span>
                            <RoleBadge role={h.role} />
                          </>
                        ) : (
                          <span class="muted">·</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3>{t('prep.enemies')}</h3>
            {stage.waves.map((w, i) => (
              <div class="wave-preview" key={i}>
                <strong>{t('prep.wave', { n: i + 1 })}</strong>
                <ul>
                  {w.enemies.map((e, j) => {
                    const d = c.enemies.get(e.enemy)!;
                    return (
                      <li key={j} class={d.tier === 'boss' ? 'boss' : ''}>
                        <InkBadge ink={e.ink ?? d.ink} /> {d.name}{' '}
                        <span class="muted small">Lv {e.level ?? stage.level}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div class="row">
          <Button
            variant="seal"
            sfx="confirm"
            onClick={() => game.startBattle()}
            testId="start-battle"
          >
            {t('prep.start')}
          </Button>
          <Button sfx="back" onClick={() => game.openStory()}>
            {t('prep.back')}
          </Button>
        </div>
      </section>
    </main>
  );
}
