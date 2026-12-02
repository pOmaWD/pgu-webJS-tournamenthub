const MAX_FACTS = 5000;

class ValidationError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function validateFacts(body) {
  const facts = body && body.facts;
  if (!Array.isArray(facts)) {
    throw new ValidationError('VALIDATION_ERROR', 'facts должен быть массивом');
  }
  if (facts.length > MAX_FACTS) {
    throw new ValidationError('TOO_MANY_FACTS', `Не больше ${MAX_FACTS} фактов`);
  }
  facts.forEach((fact, index) => {
    if (
      !fact ||
      typeof fact.group !== 'string' ||
      fact.group.length === 0 ||
      fact.group.length > 100
    ) {
      throw new ValidationError(
        'VALIDATION_ERROR',
        `facts[${index}].group должен быть непустой строкой до 100 символов`,
      );
    }
    if (typeof fact.value !== 'number' || !Number.isFinite(fact.value)) {
      throw new ValidationError(
        'VALIDATION_ERROR',
        `facts[${index}].value должен быть конечным числом`,
      );
    }
  });
  return facts;
}

function summarize(facts) {
  const groups = new Map();
  for (const fact of facts) {
    const entry = groups.get(fact.group) || { count: 0, total: 0 };
    entry.count += 1;
    entry.total += fact.value;
    groups.set(fact.group, entry);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], 'ru', { numeric: true }))
    .map(([group, entry]) => ({
      group,
      count: entry.count,
      total: entry.total,
      average: Math.round((entry.total / entry.count) * 100) / 100,
    }));
}

module.exports = { MAX_FACTS, ValidationError, validateFacts, summarize };
