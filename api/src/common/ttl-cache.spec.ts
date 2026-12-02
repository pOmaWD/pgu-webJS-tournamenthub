import { TtlCache } from './ttl-cache';

describe('TtlCache', () => {
  it('отдаёт значение до истечения срока и удаляет после', () => {
    let now = 1000;
    const cache = new TtlCache<number>(30_000, 100, () => now);
    cache.set('a', 1);
    now += 29_999;
    expect(cache.get('a')).toBe(1);
    now += 2;
    expect(cache.get('a')).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it('не хранит больше максимума ключей и вытесняет самый старый', () => {
    const cache = new TtlCache<number>(30_000, 3);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    cache.get('a');
    cache.set('d', 4);
    expect(cache.size).toBe(3);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(1);
    expect(cache.get('d')).toBe(4);
  });

  it('сто первый ключ не увеличивает размер сверх 100', () => {
    const cache = new TtlCache<number>(30_000, 100);
    for (let i = 0; i < 150; i++) cache.set(`k${i}`, i);
    expect(cache.size).toBe(100);
  });

  it('delete и clear очищают ключи', () => {
    const cache = new TtlCache<number>(30_000, 10);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.delete('a');
    expect(cache.get('a')).toBeUndefined();
    cache.clear();
    expect(cache.size).toBe(0);
  });
});
