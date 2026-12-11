import { useEffect, useMemo, useState } from 'preact/hooks';
import type { BattleSession, PortraitState } from '../../core/battleSession';
import { t } from '../../core/i18n';
import { content } from '../../data/registry';
import { buildLog } from '../../sim/log';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { InkBadge } from '../components/Badges';
import { useServices, useSignal } from '../hooks';

/** In-battle HUD (ui_ux_spec.md §5): top bar, boss bar, portraits with Ultimates, banners, results. */
export function BattleHud() {
  const { game } = useServices();
  const session = useSignal(game.session);
  if (!session) return null;
  return <Hud key={session.battle.setup.seed} session={session} />;
}

function Hud({ session }: { session: BattleSession }) {
  const { game, audio } = useServices();
  const hud = useSignal(session.hud);
  const speed = useSignal(session.speed);
  const paused = useSignal(session.paused);
  const auto = useSignal(session.auto);
  const banner = useSignal(session.banner);
  const cutIn = useSignal(session.cutIn);
  const ended = useSignal(session.ended);
  const [logOpen, setLogOpen] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const stage = session.stage;

  // Tutorial hints for the prologue battles: shown at the start, dismissed by click or after a while.
  const [hintsOpen, setHintsOpen] = useState(stage.hints.length > 0);
  useEffect(() => {
    const id = setTimeout(() => setHintsOpen(false), 12000);
    return () => clearTimeout(id);
  }, [session]);

  // Results appear after the victory/defeat beat plays out.
  useEffect(() => {
    if (!ended) return;
    audio.play(ended.result === 'victory' ? 'victory' : 'defeat');
    const id = setTimeout(() => setShowResults(true), 1400);
    return () => clearTimeout(id);
  }, [ended, audio]);

  const cast = (p: PortraitState) => {
    if (p.ready && !p.queued && session.castUlt(p.slot)) audio.play('ult');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (logOpen || showResults || e.repeat) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 5) {
        const p = session.hud.peek().portraits[n - 1];
        if (p) cast(p);
      } else if (e.key === ' ') {
        e.preventDefault();
        session.togglePause();
      } else if (e.key === 'a' || e.key === 'A') session.setAuto(!session.auto.peek());
      else if (e.key === 's' || e.key === 'S') session.cycleSpeed();
      else if (e.key === 'l' || e.key === 'L') setLogOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const mins = Math.floor(hud.timeLeft / 60);
  const secs = Math.floor(hud.timeLeft % 60);

  return (
    <main class="battle-screen" data-testid="battle">
      <header class="battle-top panel">
        <span class="battle-stage">
          {stage.id} · {stage.name}
        </span>
        <span data-testid="battle-wave">
          {t('battle.wave', { n: hud.wave + 1, total: hud.waves })}
        </span>
        <span class={`battle-timer${hud.timeLeft < 15 ? ' low' : ''}`} aria-label="Time left">
          ⧗ {mins}:{String(secs).padStart(2, '0')}
        </span>
        <div class="row">
          <Button variant="quiet" onClick={() => setLogOpen(true)} testId="battle-log">
            {t('battle.log')}
          </Button>
          <button
            type="button"
            class={`btn btn-toggle${auto ? ' on' : ''}`}
            aria-pressed={auto}
            data-testid="battle-auto"
            onClick={() => session.setAuto(!auto)}
          >
            {t('battle.auto')}
          </button>
          <button
            type="button"
            class="btn btn-toggle"
            data-testid="battle-speed"
            onClick={() => session.cycleSpeed()}
          >
            {t('battle.speed', { n: speed })}
          </button>
          <button
            type="button"
            class="btn btn-toggle"
            aria-pressed={paused}
            onClick={() => session.togglePause()}
          >
            {paused ? t('battle.resume') : t('battle.pause')}
          </button>
        </div>
      </header>

      {hud.boss && (
        <div class="boss-bar panel" data-testid="boss-bar">
          <span class="boss-name">{hud.boss.name}</span>
          <div class="bar">
            <div class="fill" style={{ width: `${hud.boss.hpPct * 100}%` }} />
          </div>
          <span class="small">
            {hud.boss.hp} / {hud.boss.maxHp}
          </span>
        </div>
      )}

      {banner && (
        <div key={banner.id} class={`battle-banner ${banner.kind}`} role="status">
          {banner.kind === 'telegraph' && '⚠ '}
          {banner.text}
        </div>
      )}
      {hintsOpen && (
        <aside
          class="battle-hints panel"
          data-testid="battle-hints"
          onClick={() => setHintsOpen(false)}
        >
          {stage.hints.map((h) => (
            <p key={h}>{t(h)}</p>
          ))}
        </aside>
      )}
      {paused && !ended && <div class="battle-banner paused">{t('battle.paused')}</div>}

      {cutIn && (
        <div key={cutIn.id} class="cut-in" aria-hidden="true">
          <span class="cut-in-name">{cutIn.name}</span>
          <span class="cut-in-ult">{cutIn.ult}</span>
        </div>
      )}

      <footer class="portraits">
        {hud.portraits.map((p, i) => (
          <button
            type="button"
            key={p.uid}
            data-testid={`portrait-${i}`}
            class={`portrait panel${p.ready ? ' ready' : ''}${p.queued ? ' queued' : ''}${p.alive ? '' : ' fallen'}`}
            disabled={!p.alive || !p.ready || p.queued || !!ended}
            title={`${p.ultName}: ${p.ultText}`}
            aria-label={`${p.name}, ${Math.round(p.hpPct * 100)}% health, Ink ${Math.floor(p.ink)}%. ${
              p.ready ? t('battle.ultReady', { key: i + 1 }) : ''
            }`}
            onClick={() => cast(p)}
          >
            <span class="portrait-key">{i + 1}</span>
            <InkRing ink={p.ink} ready={p.ready} element={p.element} />
            <span class="portrait-name">
              {p.name.replace(/^(Sir|Dame|Captain) /, '').split(' ')[0]}
            </span>
            <div class="bar hp">
              <div class="fill" style={{ width: `${p.hpPct * 100}%` }} />
            </div>
            <span class="portrait-ult small">{p.ready ? p.ultName : `${Math.floor(p.ink)}%`}</span>
          </button>
        ))}
        <Button variant="quiet" sfx="back" onClick={() => game.leaveBattle()} testId="battle-leave">
          {t('battle.leave')}
        </Button>
      </footer>

      {logOpen && <BattleLogDialog session={session} onClose={() => setLogOpen(false)} />}
      {showResults && ended && !logOpen && (
        <ResultsDialog session={session} onLog={() => setLogOpen(true)} />
      )}
    </main>
  );
}

function InkRing({ ink, ready, element }: { ink: number; ready: boolean; element: string }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <span class={`ink-ring${ready ? ' ready' : ''}`}>
      <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
        <circle cx="22" cy="22" r={r} class="ring-bg" />
        <circle
          cx="22"
          cy="22"
          r={r}
          class="ring-fill"
          stroke-dasharray={`${(c * Math.min(100, ink)) / 100} ${c}`}
          transform="rotate(-90 22 22)"
        />
      </svg>
      <InkBadge ink={element} />
    </span>
  );
}

function ResultsDialog({ session, onLog }: { session: BattleSession; onLog: () => void }) {
  const { game } = useServices();
  const end = useSignal(session.ended)!;
  const outcome = useSignal(game.outcome);
  const win = end.result === 'victory';
  const stars = [
    t('results.star1'),
    t('results.star2'),
    t('results.star3', { sec: session.stage.parTime }),
  ];
  const heroes = content().heroes;
  const time = `${Math.floor(end.seconds / 60)}:${String(Math.floor(end.seconds % 60)).padStart(2, '0')}`;
  return (
    <Dialog
      title={win ? t('results.victory') : t('results.defeat')}
      onClose={() => (win ? game.afterBattle() : game.leaveBattle())}
      testId="results"
    >
      {!win && <p>{end.reason === 'timeout' ? t('results.timeout') : t('results.wiped')}</p>}
      <ul class="star-rows">
        {stars.map((label, i) => (
          <li key={i} class={end.stars[i] ? 'on' : ''}>
            <span class="star">{end.stars[i] ? '★' : '☆'}</span> {label}
          </li>
        ))}
      </ul>
      <p class="muted">{t('results.time', { time })}</p>
      {end.mvp && (
        <p data-testid="results-mvp">
          <strong>{t('results.mvp', { name: end.mvp.name })}</strong>
          <br />
          <span class="muted small">
            {t('results.mvpStats', {
              dealt: Math.round(end.mvp.dealt),
              healed: Math.round(end.mvp.healed),
              mitigated: Math.round(end.mvp.mitigated),
            })}
          </span>
        </p>
      )}
      {outcome?.recruits.map((id) => (
        <p key={id} class="recruit">
          {t('results.recruit', { name: heroes.get(id)?.name ?? id })}
        </p>
      ))}
      <div class="row">
        {win ? (
          <Button
            variant="seal"
            sfx="confirm"
            autoFocus
            onClick={() => game.afterBattle()}
            testId="results-continue"
          >
            {t('results.continue')}
          </Button>
        ) : (
          <Button
            variant="seal"
            sfx="confirm"
            autoFocus
            onClick={() => game.retryBattle()}
            testId="results-retry"
          >
            {t('results.retry')}
          </Button>
        )}
        {win ? (
          <Button onClick={() => game.retryBattle()}>{t('results.retry')}</Button>
        ) : (
          <Button onClick={() => game.leaveBattle()}>{t('battle.leave')}</Button>
        )}
        <Button variant="quiet" onClick={onLog}>
          {t('results.log')}
        </Button>
      </div>
    </Dialog>
  );
}

function BattleLogDialog({ session, onClose }: { session: BattleSession; onClose: () => void }) {
  const [keyOnly, setKeyOnly] = useState(true);
  const lines = useMemo(
    () => buildLog(session.battle.events, (uid) => session.battle.unit(uid), session.battle.tps),
    [session],
  );
  const shown = keyOnly ? lines.filter((l) => l.kind !== 'dmg' && l.kind !== 'status') : lines;
  // Pause while reading; restore on close.
  useEffect(() => {
    const was = session.paused.peek();
    session.paused.value = true;
    return () => (session.paused.value = was);
  }, [session]);
  return (
    <Dialog title={t('log.title')} onClose={onClose} testId="log-dialog">
      <div class="row">
        <button
          type="button"
          class={`btn btn-toggle${keyOnly ? ' on' : ''}`}
          onClick={() => setKeyOnly(true)}
        >
          {t('log.filterKey')}
        </button>
        <button
          type="button"
          class={`btn btn-toggle${keyOnly ? '' : ' on'}`}
          onClick={() => setKeyOnly(false)}
        >
          {t('log.filterAll')}
        </button>
      </div>
      <ol class="battle-log">
        {shown.map((l, i) => (
          <li key={i} class={`log-${l.kind}${l.side ? ` side-${l.side}` : ''}`}>
            <span class="log-time">{l.time}</span> {l.text}
          </li>
        ))}
      </ol>
    </Dialog>
  );
}
