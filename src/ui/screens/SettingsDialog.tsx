import { t } from '../../core/i18n';
import type { Settings } from '../../core/save/schema';
import { Dialog } from '../components/Dialog';
import { useServices, useSignal } from '../hooks';

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { game } = useServices();
  const s = useSignal(game.settings);
  const set = (patch: Partial<Settings>) => void game.updateSettings(patch);

  const slider = (key: 'masterVolume' | 'musicVolume' | 'sfxVolume', label: string) => (
    <label class="field">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(s[key] * 100)}
        aria-label={label}
        onInput={(e) => set({ [key]: Number((e.target as HTMLInputElement).value) / 100 })}
      />
      <output>{Math.round(s[key] * 100)}</output>
    </label>
  );
  const toggle = (
    key: 'reduceMotion' | 'colourblindAssist' | 'highContrast' | 'skipUnseen' | 'affinityPopups',
    label: string,
  ) => (
    <label class="field toggle">
      <input
        type="checkbox"
        checked={s[key]}
        onChange={(e) => set({ [key]: (e.target as HTMLInputElement).checked })}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <Dialog title={t('settings.title')} onClose={onClose} testId="settings">
      <section>
        <h3>{t('settings.audio')}</h3>
        {slider('masterVolume', t('settings.master'))}
        {slider('musicVolume', t('settings.music'))}
        {slider('sfxVolume', t('settings.sfx'))}
      </section>
      <section>
        <h3>{t('settings.text')}</h3>
        <label class="field">
          <span>{t('settings.fontSize')}</span>
          <select
            value={s.fontSize}
            onChange={(e) =>
              set({ fontSize: (e.target as HTMLSelectElement).value as Settings['fontSize'] })
            }
          >
            <option value="s">S</option>
            <option value="m">M</option>
            <option value="l">L</option>
            <option value="xl">XL</option>
          </select>
        </label>
        <label class="field">
          <span>{t('settings.textSpeed')}</span>
          <input
            type="range"
            min={25}
            max={400}
            step={25}
            value={Math.round(s.textSpeed * 100)}
            aria-label={t('settings.textSpeed')}
            onInput={(e) => set({ textSpeed: Number((e.target as HTMLInputElement).value) / 100 })}
          />
          <output>{s.textSpeed.toFixed(2)}×</output>
        </label>
      </section>
      <section>
        <h3>{t('settings.story')}</h3>
        <label class="field">
          <span>{t('settings.autoDelay')}</span>
          <input
            type="range"
            min={3}
            max={40}
            value={Math.round(s.autoDelay * 10)}
            aria-label={t('settings.autoDelay')}
            onInput={(e) => set({ autoDelay: Number((e.target as HTMLInputElement).value) / 10 })}
          />
          <output>{s.autoDelay.toFixed(1)} s</output>
        </label>
        {toggle('skipUnseen', t('settings.skipUnseen'))}
        {toggle('affinityPopups', t('settings.affinityPopups'))}
      </section>
      <section>
        <h3>{t('settings.accessibility')}</h3>
        {toggle('reduceMotion', t('settings.reduceMotion'))}
        {toggle('colourblindAssist', t('settings.colourblindAssist'))}
        {toggle('highContrast', t('settings.highContrast'))}
      </section>
    </Dialog>
  );
}
