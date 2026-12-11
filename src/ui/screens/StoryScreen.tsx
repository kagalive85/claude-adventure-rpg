import { t } from '../../core/i18n';
import { content } from '../../data/registry';
import { Button } from '../components/Button';
import { useServices, useSignal } from '../hooks';

/** Story map (ui_ux_spec.md §3): each chapter's scenes and stages in order, with stars and locks. */
export function StoryScreen() {
  const { game } = useServices();
  useSignal(game.save); // re-render when progress changes
  const c = content();
  return (
    <main class="story-screen">
      <section class="panel story-card" data-testid="story">
        {c.chapters.map((chapter) => (
          <div key={chapter.id}>
            <h2>{chapter.title}</h2>
            <ol class="stage-list">
              {chapter.nodes.map((node, i) => {
                const unlocked = game.nodeUnlocked(chapter, i);
                const done = game.nodeDone(node);
                const stage = node.kind === 'stage' ? c.stages.get(node.id) : undefined;
                const title = node.kind === 'scene' ? node.title : (stage?.name ?? node.id);
                const stars = node.kind === 'stage' ? game.stageStars(node.id) : 0;
                const prev = chapter.nodes[i - 1];
                return (
                  <li
                    key={node.id}
                    class={`stage-node${unlocked ? '' : ' locked'}${stage?.boss ? ' boss' : ''}${
                      node.kind === 'scene' ? ' scene-node' : ''
                    }`}
                  >
                    <button
                      type="button"
                      class="stage-btn"
                      disabled={!unlocked}
                      data-testid={`stage-${node.id}`}
                      onClick={() => game.openNode(node)}
                    >
                      <span class="stage-id">{node.id}</span>
                      <span class="stage-name">
                        {title}
                        {stage?.boss && <em class="boss-tag"> · {t('story.boss')}</em>}
                      </span>
                      {node.kind === 'stage' ? (
                        <span class="stars" aria-label={`${stars} of 3 stars`}>
                          {[0, 1, 2].map((k) => (
                            <span key={k} class={k < stars ? 'star on' : 'star'}>
                              ★
                            </span>
                          ))}
                        </span>
                      ) : (
                        <span class="scene-tag">
                          ❧ {done ? t('story.replay') : t('story.scene')}
                        </span>
                      )}
                    </button>
                    {!unlocked && prev && (
                      <span class="muted small">{t('story.locked', { stage: prev.id })}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
        {game.scriptoriumOpen ? (
          <Button sfx="back" onClick={() => game.toHub()} testId="story-back">
            {t('story.back')}
          </Button>
        ) : (
          <Button sfx="back" onClick={() => void game.toTitle()} testId="story-back">
            {t('story.backTitle')}
          </Button>
        )}
      </section>
    </main>
  );
}
