export interface Fact {
  group: string;
  value: number;
}

export interface SummaryRow {
  group: string;
  count: number;
  total: number;
  average: number;
}

export const MAX_FACTS = 5000;

export class ReportUnavailableError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class ReportClient {
  constructor(
    private readonly baseUrl: string,
    private readonly key: string,
    private readonly timeoutMs: number = 3000,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async summarize(facts: Fact[]): Promise<SummaryRow[]> {
    if (facts.length > MAX_FACTS) {
      throw new ReportUnavailableError('Слишком много данных для отчёта');
    }
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}/summary`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Key': this.key,
        },
        body: JSON.stringify({ facts }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new ReportUnavailableError('Сервис отчётов недоступен');
    }
    if (!response.ok) {
      throw new ReportUnavailableError('Сервис отчётов вернул ошибку');
    }
    const data = (await response.json().catch(() => null)) as {
      items?: SummaryRow[];
    } | null;
    if (!data || !Array.isArray(data.items)) {
      throw new ReportUnavailableError('Сервис отчётов вернул неверный ответ');
    }
    return data.items;
  }
}
