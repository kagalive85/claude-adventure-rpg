import { t } from '../../core/i18n';
import { Button } from '../components/Button';
import { formatPlayTime, formatWhen } from '../format';
import { useServices, useSignal } from '../hooks';

export function HubScreen({
  openSaves,
  openSettings,
}: {
  openSaves: () => void;
  openSettings: () => void;
}) {
  const { game } = useServices();
  const save = useSignal(game.save);
  if (!save) return null;
  const c = save.currencies;
  return (
    <main class="hub-screen">
      <header class="top-bar panel">
        <div>
          <strong data-testid="scribe-name">
            {t('hub.scribe', { name: save.account.scribeName })}
          </strong>
          <span class="muted"> · {formatPlayTime(save.playTimeMs)}</span>
        </div>
        <ul class="currencies" aria-label="Currencies">
          <li title="Gilt">◈ {c.gilt}</li>
          <li title="Lore">❧ {c.lore}</li>
          <li title="Starlit Ink">✦ {c.starlitInk}</li>
          <li title="Recall Quills">✒ {c.recallQuills}</li>
        </ul>
        <div class="row">
          <Button onClick={openSaves} testId="hub-saves">
            {t('title.saves')}
          </Button>
          <Button onClick={openSettings}>{t('title.settings')}</Button>
        </div>
      </header>
      <section class="panel hub-card">
        <h2>{t('hub.title')}</h2>
        <p>{t('hub.placeholder')}</p>
        <Button variant="seal" sfx="confirm" onClick={() => game.openStory()} testId="hub-story">
          {t('hub.story')}
        </Button>
        <p class="muted">{t('hub.createdAt', { when: formatWhen(save.createdAt) })}</p>
        <Button sfx="back" onClick={() => void game.toTitle()} testId="to-title">
          {t('hub.toTitle')}
        </Button>
      </section>
    </main>
  );
}
