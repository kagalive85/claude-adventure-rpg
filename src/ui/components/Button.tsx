import type { ComponentChildren } from 'preact';
import type { SfxName } from '../../audio/engine';
import { useServices } from '../hooks';

interface Props {
  onClick: () => void;
  children: ComponentChildren;
  variant?: 'seal' | 'ink' | 'quiet';
  sfx?: SfxName;
  disabled?: boolean;
  autoFocus?: boolean;
  testId?: string;
}

/** Primary actions use the wax-seal style; secondary use ink-underlined text (art spec §7). */
export function Button({
  onClick,
  children,
  variant = 'ink',
  sfx = 'click',
  disabled,
  autoFocus,
  testId,
}: Props) {
  const { audio } = useServices();
  return (
    <button
      type="button"
      class={`btn btn-${variant}`}
      disabled={disabled}
      autoFocus={autoFocus}
      data-testid={testId}
      onMouseEnter={() => !disabled && audio.play('hover')}
      onClick={() => {
        audio.play(sfx);
        onClick();
      }}
    >
      {children}
    </button>
  );
}
