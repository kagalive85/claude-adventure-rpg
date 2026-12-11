import { useState } from 'preact/hooks';
import { t } from '../../core/i18n';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { useServices, useSignal } from '../hooks';

export function TitleScreen({
  openSaves,
  openSettings,
}: {
  openSaves: () => void;
  openSettings: () => void;
}) {
  const { game, audio } = useServices();
  const slots = useSignal(game.slots);
  const [confirming, setConfirming] = useState(false);
  const canContinue = slots.some((s) => !s.error);
  const hasAuto = slots.some((s) => s.slot === 'auto');

  const begin = () => {
    audio.play('pageTurn');
    void game.newGame();
  };

  return (
    <main class="title-screen">
      <div class="title-block">
        <h1 class="game-title" data-testid="game-title">
          <span class="title-the">The</span>
          <span class="title-main">Unwritten Saga</span>
        </h1>
        <p class="tagline">{t('game.tagline')}</p>
      </div>
      <nav class="title-menu" aria-label="Main menu">
        {canContinue && (
          <Button
            variant="seal"
            sfx="pageTurn"
            onClick={() => void game.continueGame()}
            autoFocus
            testId="continue"
          >
            {t('title.continue')}
          </Button>
        )}
        <Button
          variant={canContinue ? 'ink' : 'seal'}
          sfx="confirm"
          autoFocus={!canContinue}
          testId="new-game"
          onClick={() => (hasAuto ? setConfirming(true) : begin())}
        >
          {t('title.newGame')}
        </Button>
        <Button onClick={openSaves} testId="open-saves">
          {t('title.saves')}
        </Button>
        <Button onClick={openSettings} testId="open-settings">
          {t('title.settings')}
        </Button>
      </nav>
      <footer class="version">{t('title.version', { version: __APP_VERSION__ })}</footer>
      {confirming && (
        <Dialog title={t('title.newGame')} onClose={() => setConfirming(false)}>
          <p>{t('title.confirmOverwrite')}</p>
          <div class="row">
            <Button
              variant="seal"
              sfx="confirm"
              testId="confirm-new"
              onClick={() => (setConfirming(false), begin())}
            >
              {t('common.confirm')}
            </Button>
            <Button sfx="back" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </Button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
