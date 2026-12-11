import { useEffect, useState } from 'preact/hooks';
import type { SceneSession } from '../../core/sceneSession';
import { t } from '../../core/i18n';
import { sliceSpans, type Span } from '../../narrative/markup';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { useServices, useSignal } from '../hooks';

/** Dialogue box, choices and scene controls over the VN stage (narrative_systems_spec.md §4). */
export function SceneScreen() {
  const { game } = useServices();
  const session = useSignal(game.scene);
  if (!session) return null;
  return <Scene key={session.id} session={session} />;
}

interface Popup {
  id: number;
  text: string;
}

function Scene({ session }: { session: SceneSession }) {
  const { game, audio } = useServices();
  const line = useSignal(session.line);
  const reveal = useSignal(session.reveal);
  const choices = useSignal(session.choices);
  const auto = useSignal(session.auto);
  const skipping = useSignal(session.skipping);
  const recap = useSignal(session.recap);
  const settings = useSignal(game.settings);
  const [logOpen, setLogOpen] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [popups, setPopups] = useState<Popup[]>([]);
  const modal = logOpen || confirmSkip || recap !== null;

  // "+Pip" when a choice changes affinity.
  useEffect(
    () =>
      session.on((e) => {
        if (e.t !== 'affinity' || !game.settings.peek().affinityPopups || e.amount <= 0) return;
        const id = Date.now() + Math.random();
        setPopups((p) => [...p, { id, text: `+${e.name}` }]);
        setTimeout(() => setPopups((p) => p.filter((x) => x.id !== id)), 1800);
      }),
    [session, game],
  );

  const advance = () => {
    if (hidden) return setHidden(false);
    session.advance();
  };
  const choose = (index: number) => {
    audio.play('confirm');
    session.choose(index);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modal || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'enter') {
        if (choices) return;
        e.preventDefault();
        advance();
      } else if (choices && /^[1-9]$/.test(k)) {
        const c = choices[Number(k) - 1];
        if (c) choose(c.index);
      } else if (k === 'a') session.setAuto(!session.auto.peek());
      else if (k === 's') session.setSkipping(!session.skipping.peek());
      else if (k === 'l') setLogOpen(true);
      else if (k === 'h') setHidden((h) => !h);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const shown = line ? sliceSpans(line.spans, Math.floor(reveal)) : [];
  const done = !!line && reveal >= line.chars;
  const style = line?.style;

  return (
    <main
      class={`scene-screen${hidden ? ' ui-hidden' : ''}`}
      data-testid="scene"
      onClick={() => !modal && advance()}
    >
      {popups.map((p) => (
        <div key={p.id} class="affinity-pop" aria-live="polite">
          ❦ {p.text}
        </div>
      ))}

      {choices && !hidden && (
        <div
          class="choices"
          role="group"
          aria-label={t('scene.choices')}
          onClick={(e) => e.stopPropagation()}
        >
          {choices.map((c, i) => (
            <button
              type="button"
              key={c.index}
              class="choice"
              data-testid={`choice-${i}`}
              autoFocus={i === 0}
              onMouseEnter={() => audio.play('hover')}
              onClick={() => choose(c.index)}
            >
              <span class="choice-key">{i + 1}</span> {c.text}
            </button>
          ))}
        </div>
      )}

      {line && !hidden && (
        <section
          class={`dialogue panel${line.name ? '' : ' narration'}${style?.voice ? ' voice' : ''}`}
          data-testid="dialogue"
          aria-live="polite"
        >
          {line.name && (
            <div
              class="nameplate"
              style={{ background: line.color ?? undefined }}
              data-testid="nameplate"
            >
              {line.name}
            </div>
          )}
          <p
            class={`dialogue-text${style?.strike ? ' strike' : ''}${style?.redact ? ' redact' : ''}${
              settings.reduceMotion ? ' calm' : ''
            }`}
          >
            <Spans spans={shown} />
            <span class="sr-only">
              {line.plain.slice(shown.reduce((n, s) => n + s.text.length, 0))}
            </span>
          </p>
          {done && !choices && (
            <span class="continue-mark" aria-hidden="true">
              ▼
            </span>
          )}
          <div class="scene-controls" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              class={`btn btn-toggle${auto ? ' on' : ''}`}
              aria-pressed={auto}
              data-testid="scene-auto"
              onClick={() => session.setAuto(!auto)}
            >
              {t('scene.auto')}
            </button>
            <button
              type="button"
              class={`btn btn-toggle${skipping ? ' on' : ''}`}
              aria-pressed={skipping}
              data-testid="scene-skip"
              title={settings.skipUnseen ? t('scene.skipAllHint') : t('scene.skipSeenHint')}
              onClick={() => session.setSkipping(!skipping)}
            >
              {t('scene.skip')}
            </button>
            <button
              type="button"
              class="btn btn-toggle"
              data-testid="scene-log"
              onClick={() => setLogOpen(true)}
            >
              {t('scene.log')}
            </button>
            <button
              type="button"
              class="btn btn-toggle"
              data-testid="scene-skip-scene"
              onClick={() => setConfirmSkip(true)}
            >
              {t('scene.skipScene')}
            </button>
          </div>
        </section>
      )}

      {logOpen && <BacklogDialog session={session} onClose={() => setLogOpen(false)} />}
      {confirmSkip && (
        <Dialog
          title={t('scene.skipScene')}
          onClose={() => setConfirmSkip(false)}
          testId="skip-confirm"
        >
          <p>{t('scene.skipConfirm')}</p>
          <div class="row">
            <Button
              variant="seal"
              autoFocus
              testId="skip-confirm-yes"
              onClick={() => {
                setConfirmSkip(false);
                session.skipScene();
              }}
            >
              {t('scene.skipYes')}
            </Button>
            <Button onClick={() => setConfirmSkip(false)}>{t('common.cancel')}</Button>
          </div>
        </Dialog>
      )}
      {recap !== null && (
        <Dialog title={t('scene.recap')} onClose={() => session.finish()} testId="recap">
          <p class="recap-text">{recap}</p>
          <div class="row">
            <Button
              variant="seal"
              sfx="pageTurn"
              autoFocus
              testId="recap-continue"
              onClick={() => session.finish()}
            >
              {t('scene.continue')}
            </Button>
          </div>
        </Dialog>
      )}
    </main>
  );
}

/** Inline markup: italic/bold, and per-letter shake / wave / ink / pale effects. */
function Spans({ spans }: { spans: Span[] }) {
  let n = 0;
  return (
    <>
      {spans.map((s, i) => {
        const cls = s.styles.map((x) => `mk-${x}`).join(' ');
        const perLetter = s.styles.some((x) => x === 'shake' || x === 'wave');
        if (!perLetter)
          return (
            <span key={i} class={cls}>
              {s.text}
            </span>
          );
        return (
          <span key={i} class={cls}>
            {[...s.text].map((ch, j) => (
              <span key={j} class="mk-letter" style={{ animationDelay: `${(n++ % 12) * 0.06}s` }}>
                {ch}
              </span>
            ))}
          </span>
        );
      })}
    </>
  );
}

function BacklogDialog({ session, onClose }: { session: SceneSession; onClose: () => void }) {
  const log = useSignal(session.backlog);
  useEffect(() => {
    const el = document.querySelector('.backlog');
    if (el) el.scrollTop = el.scrollHeight;
  }, []);
  return (
    <Dialog title={t('scene.log')} onClose={onClose} testId="backlog">
      <ol class="backlog">
        {log.map((e, i) => (
          <li key={i} class={`backlog-${e.kind}${e.name ? '' : ' narration'}`}>
            {e.kind === 'choice' ? (
              <span class="backlog-choice">▸ {e.text}</span>
            ) : (
              <>
                {e.name && <strong>{e.name}: </strong>}
                {e.text}
              </>
            )}
          </li>
        ))}
      </ol>
    </Dialog>
  );
}
