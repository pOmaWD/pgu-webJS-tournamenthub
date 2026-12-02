import { Injectable } from '@nestjs/common';
import { TtlCache } from './ttl-cache';

export const CACHE_TTL_MS = 30_000;
export const CACHE_MAX_KEYS = 100;

@Injectable()
export class CacheService {
  private readonly cache = new TtlCache<unknown>(CACHE_TTL_MS, CACHE_MAX_KEYS);
  private readonly epochs = new Map<string, number>();

  get<T>(key: string): T | undefined {
    return this.cache.get(key) as T | undefined;
  }

  epoch(key: string): number {
    return this.epochs.get(key) ?? 0;
  }

  setIfEpoch(key: string, value: unknown, epoch: number) {
    if (this.epoch(key) === epoch) this.cache.set(key, value);
  }

  invalidate(key: string) {
    this.epochs.set(key, this.epoch(key) + 1);
    this.cache.delete(key);
  }

  clear() {
    this.cache.clear();
  }

  get size() {
    return this.cache.size;
  }
}
