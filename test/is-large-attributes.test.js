'use strict';
// Loads the CJS build: PARSER_BUILD=<path> overrides the default.
const assert = require('node:assert');
const path = require('node:path');

const parse = require(process.env.PARSER_BUILD || path.join(__dirname, '..', 'dist', 'cjs', 'index.js'));

const attrs = (n) => Array.from({ length: n }, (_, i) => `a${i}="v${i}"`).join(' ');

describe('attribute parsing', () => {
  it('parses double-quoted, single-quoted and unquoted values', () => {
    const { root } = parse('<a x="1" y=\'2\' z=3>t</a>');
    assert.deepStrictEqual(root.attributes, { x: '1', y: '2', z: '3' });
    assert.deepStrictEqual(root.children, [{ type: 'Text', content: 't' }]);
  });

  it('a ">" inside a quoted value does not end the tag', () => {
    const { root } = parse('<a x="a > b">t</a>');
    assert.strictEqual(root.attributes.x, 'a > b');
  });

  it('parses attributes spread over several lines', () => {
    const { root } = parse('<a\n  x="1"\n  y="2"\n>t</a>');
    assert.deepStrictEqual(root.attributes, { x: '1', y: '2' });
  });

  it('self-closing elements end attribute parsing', () => {
    const { root } = parse('<r><a x="1"/><b y="2" /></r>');
    const [a, b] = root.children;
    assert.deepStrictEqual([a.name, a.attributes, a.children], ['a', { x: '1' }, null]);
    assert.deepStrictEqual([b.name, b.attributes, b.children], ['b', { y: '2' }, null]);
  });

  it('processing instruction attributes end at "?>"', () => {
    const { declaration, root } = parse('<?xml version="1.0" encoding="UTF-8"?><r/>');
    assert.deepStrictEqual(declaration, { name: 'xml', type: 'ProcessingInstruction', content: 'version="1.0" encoding="UTF-8"' });
    assert.strictEqual(root.name, 'r');
  });

  it('elements with many attributes keep every attribute in order', () => {
    const { root } = parse(`<r><d ${attrs(500)}>x</d></r>`);
    const keys = Object.keys(root.children[0].attributes);
    assert.strictEqual(keys.length, 500);
    assert.strictEqual(keys[0], 'a0');
    assert.strictEqual(keys[499], 'a499');
    assert.strictEqual(root.children[0].attributes.a499, 'v499');
  });

  it('nested elements', () => {
    const { root } = parse('<a><b x="1"><c y="2"/></b></a>');
    assert.strictEqual(root.children[0].children[0].attributes.y, '2');
  });
});

describe('malformed input', () => {
  it('no root element throws ParsingError', () => {
    assert.throws(() => parse('not xml'), (e) => e.cause === 'Root Element not found');
  });
  it('multiple roots throw', () => {
    assert.throws(() => parse('<a/><b/>'), /multiple root/);
  });
  it('strict mode rejects mismatched closing tag', () => {
    assert.throws(() => parse('<a></b>', { strictMode: true }), (e) => /Closing tag not matching/.test(e.cause));
  });
});

describe('performance regression (issue: quadratic is())', () => {
  const build = (n) => `<r ${attrs(n)} />`;
  const measure = (xml) => {
    const start = process.hrtime.bigint();
    parse(xml);
    return Number(process.hrtime.bigint() - start) / 1e6;
  };
  const medianTime = (xml) => {
    const samples = [measure(xml), measure(xml), measure(xml)].sort((a, b) => a - b);
    return samples[1];
  };

  it('scales near-linearly with the number of attributes', () => {
    const small = build(15000);
    const large = build(30000);

    measure(build(1000)); // warm-up

    const t1 = medianTime(small);
    const t2 = medianTime(large);

    // Doubling input should be much closer to 2x than 4x.
    assert.ok(
      t2 / t1 < 3.2,
      `2x attributes took ${(t2 / t1).toFixed(2)}x as long (t1=${t1.toFixed(0)}ms, t2=${t2.toFixed(0)}ms)`
    );
  });
});
