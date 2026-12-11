import { t } from '../../core/i18n';
import { content } from '../../data/registry';
import { Button } from '../components/Button';
import { useServices, useSignal } from '../hooks';

/** Story map, Prologue only for now (ui_ux_spec.md §3): stage nodes with stars and locks. */
export function StoryScreen() {
  const { game } = useServices();
  useSignal(game.save); // re-render when stars change
  const stages = content().stageList.filter((s) => s.id.startsWith('P-'));
  return (
    <main class="story-screen">
      <section class="panel story-card" data-testid="story">
        <h2>{t('story.title')}</h2>
        <ol class="stage-list">
          {stages.map((s) => {
            const unlocked = game.isStageUnlocked(s);
            const stars = game.stageStars(s.id);
            return (
              <li
                key={s.id}
                class={`stage-node${unlocked ? '' : ' locked'}${s.boss ? ' boss' : ''}`}
              >
                <button
                  type="button"
                  class="stage-btn"
                  disabled={!unlocked}
                  data-testid={`stage-${s.id}`}
                  onClick={() => game.openPrep(s.id)}
                >
                  <span class="stage-id">{s.id}</span>
                  <span class="stage-name">
                    {s.name}
                    {s.boss && <em class="boss-tag"> · {t('story.boss')}</em>}
                  </span>
                  <span class="stars" aria-label={`${stars} of 3 stars`}>
                    {[0, 1, 2].map((i) => (
                      <span key={i} class={i < stars ? 'star on' : 'star'}>
                        ★
                      </span>
                    ))}
                  </span>
                </button>
                {!unlocked && s.requires && (
                  <span class="muted small">{t('story.locked', { stage: s.requires })}</span>
                )}
              </li>
            );
          })}
        </ol>
        <Button sfx="back" onClick={() => game.toHub()} testId="story-back">
          {t('story.back')}
        </Button>
      </section>
    </main>
  );
}
