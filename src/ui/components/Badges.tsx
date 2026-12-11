/** Ink and role badges: shape + colour + text label, never colour alone (ui_ux_spec.md §8). */
const INK_GLYPH: Record<string, string> = {
  flame: '🜂',
  wild: '◆',
  stone: '■',
  storm: '✦',
  tide: '●',
};
const ROLE_GLYPH: Record<string, string> = {
  vanguard: '⛨',
  striker: '⚔',
  arcanist: '✺',
  warden: '⌖',
  support: '✚',
};

export function InkBadge({ ink }: { ink: string }) {
  return (
    <span
      class={`ink-badge ink-${ink}`}
      title={ink[0]!.toUpperCase() + ink.slice(1)}
      aria-label={`${ink} Ink`}
    >
      {INK_GLYPH[ink] ?? '?'}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  return (
    <span class="role-badge" title={role[0]!.toUpperCase() + role.slice(1)} aria-label={role}>
      {ROLE_GLYPH[role] ?? '?'}
    </span>
  );
}
