import { csvCell, csvRow, neutralizeFormula } from './csv';

describe('csv', () => {
  it('нейтрализует значения, которые таблица прочтёт как формулу', () => {
    for (const value of ['=1+1', '+7', '-2', '@SUM(A1)', '\tтаб', '\rвозврат']) {
      expect(neutralizeFormula(value).startsWith("'")).toBe(true);
    }
    expect(neutralizeFormula('Обычное имя')).toBe('Обычное имя');
  });

  it('экранирует кавычки, запятые и переводы строк', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
  });

  it('числа записываются как есть, пустые значения как пустая ячейка', () => {
    expect(csvCell(0)).toBe('0');
    expect(csvCell(-3)).toBe('-3');
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });

  it('строка завершается переводом CRLF', () => {
    expect(csvRow(['a', 1, null])).toBe('a,1,\r\n');
  });
});
