import { openDB, type IDBPDatabase } from 'idb';

/** Key/value persistence for save records and preferences. */
export interface KeyValueStorage {
  get(store: StoreName, key: string): Promise<unknown>;
  put(store: StoreName, key: string, value: unknown): Promise<void>;
  delete(store: StoreName, key: string): Promise<void>;
  keys(store: StoreName): Promise<string[]>;
}

export type StoreName = 'saves' | 'prefs';

const DB_NAME = 'the-unwritten-saga';
const DB_VERSION = 1;

export class IndexedDbStorage implements KeyValueStorage {
  private dbPromise: Promise<IDBPDatabase>;

  constructor(dbName = DB_NAME, factory?: IDBFactory) {
    // `factory` lets tests inject fake-indexeddb.
    if (factory) (globalThis as { indexedDB?: IDBFactory }).indexedDB ??= factory;
    this.dbPromise = openDB(dbName, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves');
        if (!db.objectStoreNames.contains('prefs')) db.createObjectStore('prefs');
      },
    });
  }

  async get(store: StoreName, key: string) {
    return (await this.dbPromise).get(store, key);
  }
  async put(store: StoreName, key: string, value: unknown) {
    await (await this.dbPromise).put(store, value, key);
  }
  async delete(store: StoreName, key: string) {
    await (await this.dbPromise).delete(store, key);
  }
  async keys(store: StoreName) {
    return (await (await this.dbPromise).getAllKeys(store)).map(String);
  }
}

/** In-memory storage for tests and as a fallback when IndexedDB is unavailable (private mode). */
export class MemoryStorage implements KeyValueStorage {
  private data = new Map<string, unknown>();
  private k(store: StoreName, key: string) {
    return `${store}/${key}`;
  }
  async get(store: StoreName, key: string) {
    const v = this.data.get(this.k(store, key));
    return v === undefined ? undefined : structuredClone(v);
  }
  async put(store: StoreName, key: string, value: unknown) {
    this.data.set(this.k(store, key), structuredClone(value));
  }
  async delete(store: StoreName, key: string) {
    this.data.delete(this.k(store, key));
  }
  async keys(store: StoreName) {
    const prefix = `${store}/`;
    return [...this.data.keys()]
      .filter((k) => k.startsWith(prefix))
      .map((k) => k.slice(prefix.length));
  }
}
