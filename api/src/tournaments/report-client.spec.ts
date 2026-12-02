import { ReportClient, ReportUnavailableError } from './report-client';

const okResponse = (items: unknown) =>
  ({ ok: true, json: async () => ({ items }) }) as unknown as Response;

describe('ReportClient', () => {
  it('передаёт внутренний ключ и факты, возвращает строки отчёта', async () => {
    const fetchFn = jest.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      okResponse([{ group: 'Тур 1', count: 1, total: 3, average: 3 }]),
    );
    const client = new ReportClient('http://report', 'secret', 3000, fetchFn as unknown as typeof fetch);
    const rows = await client.summarize([{ group: 'Тур 1', value: 3 }]);
    expect(rows).toEqual([{ group: 'Тур 1', count: 1, total: 3, average: 3 }]);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('http://report/summary');
    expect((init?.headers as Record<string, string>)['X-Internal-Key']).toBe('secret');
    expect(JSON.parse(init?.body as string)).toEqual({ facts: [{ group: 'Тур 1', value: 3 }] });
  });

  it('сетевая ошибка и статус не 2xx превращаются в ReportUnavailableError', async () => {
    const failing = new ReportClient('http://report', 'k', 3000, (async () => {
      throw new Error('ECONNREFUSED');
    }) as unknown as typeof fetch);
    await expect(failing.summarize([])).rejects.toBeInstanceOf(ReportUnavailableError);

    const bad = new ReportClient('http://report', 'k', 3000, (async () =>
      ({ ok: false, status: 500 }) as Response) as unknown as typeof fetch);
    await expect(bad.summarize([])).rejects.toBeInstanceOf(ReportUnavailableError);
  });

  it('не отправляет больше 5000 фактов', async () => {
    const fetchFn = jest.fn();
    const client = new ReportClient('http://report', 'k', 3000, fetchFn as unknown as typeof fetch);
    const facts = Array.from({ length: 5001 }, () => ({ group: 'g', value: 1 }));
    await expect(client.summarize(facts)).rejects.toBeInstanceOf(ReportUnavailableError);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('неверная форма ответа считается сбоем сервиса', async () => {
    const client = new ReportClient('http://report', 'k', 3000, (async () =>
      ({ ok: true, json: async () => ({ oops: true }) }) as unknown as Response) as unknown as typeof fetch);
    await expect(client.summarize([])).rejects.toBeInstanceOf(ReportUnavailableError);
  });
});
