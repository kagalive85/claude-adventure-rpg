import { signal } from '@preact/signals-core';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error';
}

export const toasts = signal<Toast[]>([]);
let nextId = 1;

export function showToast(text: string, kind: Toast['kind'] = 'info', ms = 3500): void {
  const id = nextId++;
  toasts.value = [...toasts.value, { id, text, kind }];
  setTimeout(() => (toasts.value = toasts.value.filter((x) => x.id !== id)), ms);
}
