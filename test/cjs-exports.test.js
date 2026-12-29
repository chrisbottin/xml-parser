'use strict';
const assert = require('node:assert');
const path = require('node:path');

const parse = require(process.env.PARSER_BUILD || path.join(__dirname, '..', 'dist', 'cjs', 'index.js'));

describe('CommonJS build', () => {
  it('exports ParsingError next to the parser function', () => {
    assert.strictEqual(typeof parse, 'function');
    assert.throws(() => parse(''), (err) => err instanceof parse.ParsingError);
  });

  it('exports ParsingError to ES modules', async () => {
    const ns = await import('../dist/cjs/index.js');
    assert.strictEqual(ns.default, parse);
    assert.strictEqual(ns.ParsingError, parse.ParsingError);
    assert.strictEqual(typeof ns.ParsingError, 'function');
  });
});
