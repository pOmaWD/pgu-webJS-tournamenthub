const assert = require('node:assert/strict');
const { after, before, describe, it } = require('node:test');
const { createApp } = require('../src/app');

const KEY = 'unit-test-key';
let server;
let base;

before(async () => {
  server = createApp({ internalKey: KEY }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
});

function post(body, key = KEY) {
  return fetch(`${base}/summary`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { 'X-Internal-Key': key } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('report-service', () => {
  it('GET /health отвечает без ключа', async () => {
    const res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  });

  it('считает count, total и среднее по группам', async () => {
    const res = await post({
      facts: [
        { group: 'Тур 2', value: 4 },
        { group: 'Тур 1', value: 3 },
        { group: 'Тур 1', value: 0 },
      ],
    });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).items, [
      { group: 'Тур 1', count: 2, total: 3, average: 1.5 },
      { group: 'Тур 2', count: 1, total: 4, average: 4 },
    ]);
  });

  it('пустой набор фактов даёт пустой список', async () => {
    const res = await post({ facts: [] });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).items, []);
  });

  it('без ключа и с неверным ключом отвечает 401', async () => {
    assert.equal((await post({ facts: [] }, null)).status, 401);
    assert.equal((await post({ facts: [] }, 'wrong')).status, 401);
  });

  it('отклоняет неверные типы, нечисловые значения и лишние 5000 фактов', async () => {
    assert.equal((await post({ facts: [{ group: 1, value: 1 }] })).status, 400);
    assert.equal((await post({ facts: [{ group: 'a', value: '1' }] })).status, 400);
    assert.equal((await post({ facts: [{ group: 'a', value: null }] })).status, 400);
    assert.equal((await post({ nothing: true })).status, 400);
    assert.equal((await post('{broken')).status, 400);
    const many = Array.from({ length: 5001 }, () => ({ group: 'g', value: 1 }));
    const res = await post({ facts: many });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, 'TOO_MANY_FACTS');
  });

  it('ровно 5000 фактов принимаются', async () => {
    const facts = Array.from({ length: 5000 }, () => ({ group: 'g', value: 2 }));
    const res = await post({ facts });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).items, [{ group: 'g', count: 5000, total: 10000, average: 2 }]);
  });
});
