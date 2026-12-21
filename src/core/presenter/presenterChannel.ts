import type { PresenterPayload } from '../types/core';

const CHANNEL_NAME = 'moallemyar-presenter-v1';
const STORAGE_KEY = 'moallemyar_last_presenter_state';

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(CHANNEL_NAME);
  }
  return sharedChannel;
}

export function broadcastToPresenter(payload: Omit<PresenterPayload, 'sentAt'>): void {
  const full: PresenterPayload = { ...payload, sentAt: Date.now() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(full));
  } catch {
    // ignore storage quota
  }
  try {
    getChannel()?.postMessage(full);
  } catch {
    // ignore
  }
}

export function subscribePresenter(onMessage: (payload: PresenterPayload) => void): () => void {
  // خواندن آخرین وضعیت ذخیره‌شده هنگام باز شدن پنجره ارائه
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      onMessage(JSON.parse(raw) as PresenterPayload);
    }
  } catch {
    // ignore
  }

  const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
  if (ch) {
    ch.onmessage = (ev) => {
      if (ev.data) onMessage(ev.data as PresenterPayload);
    };
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        onMessage(JSON.parse(ev.newValue) as PresenterPayload);
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    ch?.close();
    window.removeEventListener('storage', onStorage);
  };
}

export function openPresenterWindow(): void {
  const url = `${window.location.origin}${window.location.pathname}#/presenter`;
  window.open(url, 'MoallemYarPresenter', 'width=1100,height=720,menubar=no,toolbar=no,location=no');
}
