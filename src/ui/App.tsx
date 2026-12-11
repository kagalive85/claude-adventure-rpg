import { useState } from 'preact/hooks';
import { t } from '../core/i18n';
import { Button } from './components/Button';
import { Dialog } from './components/Dialog';
import { useServices, useSignal } from './hooks';
import { BattleHud } from './screens/BattleHud';
import { HubScreen } from './screens/HubScreen';
import { PrepScreen } from './screens/PrepScreen';
import { SceneScreen } from './screens/SceneScreen';
import { SavesDialog } from './screens/SavesDialog';
import { SettingsDialog } from './screens/SettingsDialog';
import { StoryScreen } from './screens/StoryScreen';
import { TitleScreen } from './screens/TitleScreen';
import { toasts } from './toast';

type Overlay = 'none' | 'saves' | 'settings';

export function App() {
  const { game } = useServices();
  const screen = useSignal(game.screen);
  const loadError = useSignal(game.loadError);
  const toastList = useSignal(toasts);
  const [overlay, setOverlay] = useState<Overlay>('none');
  const close = () => setOverlay('none');
  const nav = { openSaves: () => setOverlay('saves'), openSettings: () => setOverlay('settings') };

  return (
    <>
      {screen === 'title' && <TitleScreen {...nav} />}
      {screen === 'hub' && <HubScreen {...nav} />}
      {screen === 'story' && <StoryScreen />}
      {screen === 'prep' && <PrepScreen />}
      {screen === 'battle' && <BattleHud />}
      {screen === 'scene' && <SceneScreen />}
      {overlay === 'saves' && <SavesDialog onClose={close} />}
      {overlay === 'settings' && <SettingsDialog onClose={close} />}
      {loadError && (
        <Dialog title={t('saves.title')} onClose={() => (game.loadError.value = null)}>
          <p>{t('error.saveLoad')}</p>
          <p class="muted">{loadError.message}</p>
          <div class="row">
            {loadError.hasBackup && (
              <Button variant="seal" onClick={() => void game.restoreBackup(loadError.slot)}>
                {t('saves.restoreBackup')}
              </Button>
            )}
            <Button onClick={() => (game.loadError.value = null)}>{t('common.close')}</Button>
          </div>
        </Dialog>
      )}
      <div class="toasts" role="status" aria-live="polite">
        {toastList.map((x) => (
          <div key={x.id} class={`toast panel ${x.kind}`}>
            {x.text}
          </div>
        ))}
      </div>
    </>
  );
}
