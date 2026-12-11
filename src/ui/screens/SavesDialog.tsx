import { useRef } from 'preact/hooks';
import { t } from '../../core/i18n';
import { SLOTS, type SlotId } from '../../core/save/saveManager';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { formatPlayTime, formatWhen } from '../format';
import { useServices, useSignal } from '../hooks';
import { showToast } from '../toast';

export function SavesDialog({ onClose }: { onClose: () => void }) {
  const { game } = useServices();
  const slots = useSignal(game.slots);
  const save = useSignal(game.save);
  const fileRef = useRef<HTMLInputElement>(null);
  const inGame = save !== null;

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) showToast(ok);
    } catch (e) {
      showToast(
        t('error.generic', { reason: e instanceof Error ? e.message : String(e) }),
        'error',
      );
    }
  };

  const doExport = () =>
    run(async () => {
      const text = await game.exportCurrent();
      const blob = new Blob([text], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `unwritten-saga-${new Date().toISOString().slice(0, 10)}.tus`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, t('saves.exported'));

  const doImport = async (file: File) => {
    try {
      await game.importText(await file.text());
      showToast(t('saves.imported'));
      onClose();
    } catch (e) {
      showToast(
        t('saves.importFailed', { reason: e instanceof Error ? e.message : String(e) }),
        'error',
        6000,
      );
    }
  };

  const label = (slot: SlotId) =>
    slot === 'auto' ? t('saves.autosave') : t('saves.slot', { n: slot.slice(4) });

  return (
    <Dialog title={t('saves.title')} onClose={onClose} testId="saves">
      <ul class="slot-list">
        {SLOTS.map((slot) => {
          const info = slots.find((s) => s.slot === slot);
          return (
            <li class="slot" key={slot} data-testid={`slot-${slot}`}>
              <div class="slot-info">
                <strong>{label(slot)}</strong>
                {info ? (
                  info.error ? (
                    <span class="error-text">{info.error}</span>
                  ) : (
                    <span>
                      {info.scribeName} · {formatPlayTime(info.playTimeMs)} ·{' '}
                      {t('saves.lastPlayed', { when: formatWhen(info.savedAt) })}
                    </span>
                  )
                ) : (
                  <span class="muted">{t('saves.empty')}</span>
                )}
              </div>
              <div class="slot-actions">
                {info && !info.error && (
                  <Button
                    sfx="pageTurn"
                    onClick={() => run(async () => (await game.loadSlot(slot)) && onClose())}
                  >
                    {t('saves.load')}
                  </Button>
                )}
                {inGame && slot !== 'auto' && (
                  <Button
                    onClick={() =>
                      run(() => game.saveToSlot(slot), t('saves.saved', { n: slot.slice(4) }))
                    }
                  >
                    {t('saves.saveHere')}
                  </Button>
                )}
                {info?.hasBackup && (
                  <Button
                    onClick={() =>
                      run(async () => {
                        await game.restoreBackup(slot);
                        onClose();
                      }, t('saves.restored'))
                    }
                  >
                    {t('saves.restoreBackup')}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div class="row">
        {inGame && <Button onClick={doExport}>{t('saves.export')}</Button>}
        <Button onClick={() => fileRef.current?.click()}>{t('saves.import')}</Button>
        <input
          ref={fileRef}
          type="file"
          accept=".tus,.txt"
          hidden
          data-testid="import-file"
          onChange={(e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            if (f) void doImport(f);
            (e.target as HTMLInputElement).value = '';
          }}
        />
      </div>
    </Dialog>
  );
}
