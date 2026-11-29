import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { type Store } from './domain';
import { demoStore } from './seed';

const KEY = 'kasirbon.store.v1';
export const newId = Crypto.randomUUID;
export const hashPin = (id: string, pin: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, 'kasirbon:' + id + ':' + pin);

export type Commit = <T>(change: (current: Store) => { store: Store; result: T }) => Promise<T>;
export const messageOf = (error: unknown) => error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.';

function decode(raw: string): Store {
  const next: Store = JSON.parse(raw);
  if (next?.version !== 1 || !Array.isArray(next.products) || !Array.isArray(next.sales) ||
      !Array.isArray(next.customers) || !Array.isArray(next.payments) || !Array.isArray(next.movements) ||
      !next.profile || !Number.isInteger(next.sequence)) {
    throw new Error('Format data toko tidak dapat dibaca.');
  }
  return next;
}

export function useStore() {
  const [store, setStore] = useState<Store>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const active = useRef<Store | undefined>(undefined);
  const writing = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        const next = raw ? decode(raw) : await demoStore(hashPin);
        if (cancelled) return;
        active.current = next;
        setStore(next);
      } catch (loadError) {
        if (!cancelled) setError('Gagal membuka data toko. ' + messageOf(loadError));
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [attempt]);

  const commit: Commit = async change => {
    if (writing.current || !active.current) throw new Error('Penyimpanan sedang berjalan. Coba lagi.');
    const snapshot = active.current;
    const web = Platform.OS === 'web';
    const persist = async () => {
      const raw = web ? await AsyncStorage.getItem(KEY) : null;
      const next = change(raw ? decode(raw) : snapshot);
      try {
        await AsyncStorage.setItem(KEY, JSON.stringify(next.store));
      } catch {
        throw new Error('Data belum tersimpan. Periksa ruang penyimpanan dan coba lagi.');
      }
      active.current = next.store;
      setStore(next.store);
      return next.result;
    };
    writing.current = true;
    try {
      return await (web && navigator.locks ? navigator.locks.request(KEY, persist) : persist());
    } finally {
      writing.current = false;
    }
  };

  return { store, error, commit, retry: () => { setError(''); setAttempt(value => value + 1); } };
}
