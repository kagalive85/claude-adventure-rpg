import { effect, type ReadonlySignal } from '@preact/signals-core';
import { createContext } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { AudioEngine } from '../audio/engine';
import type { Game } from '../core/game';

/** Subscribe a component to a signal. */
export function useSignal<T>(sig: ReadonlySignal<T>): T {
  const [value, setValue] = useState(sig.peek());
  useEffect(() => effect(() => setValue(sig.value)), [sig]);
  return value;
}

export interface Services {
  game: Game;
  audio: AudioEngine;
}
export const ServicesContext = createContext<Services | null>(null);
export function useServices(): Services {
  const s = useContext(ServicesContext);
  if (!s) throw new Error('ServicesContext missing');
  return s;
}
