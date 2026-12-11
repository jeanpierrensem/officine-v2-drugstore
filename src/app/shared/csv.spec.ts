import { parseCsv } from './csv';

describe('parseCsv', () => {
  it('parses semicolon files with a BOM and blank lines', () => {
    expect(parseCsv('﻿name;login\r\nA;a\r\n\r\nB;b\r\n')).toEqual([
      ['name', 'login'],
      ['A', 'a'],
      ['B', 'b'],
    ]);
  });

  it('handles quoted fields, escaped quotes and commas', () => {
    expect(parseCsv('n,l\n"Doe, John","say ""hi"""')).toEqual([
      ['n', 'l'],
      ['Doe, John', 'say "hi"'],
    ]);
  });
});
