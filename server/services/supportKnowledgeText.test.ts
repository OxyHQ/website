import { describe, expect, test } from 'bun:test';
import {
  cleanTags,
  clipText,
  knowledgeUrl,
  parseFrontMatter,
  resolveKnowledgeLocale,
  toPlainText,
} from './supportKnowledgeText.js';

describe('toPlainText, markup that rebuilds itself', () => {
  test('removes a comment or a script assembled from the pieces a first removal leaves', () => {
    const nestedComment = toPlainText('before <!<!-- x -->-- hidden --> after');
    expect(nestedComment).not.toContain('<!--');
    expect(nestedComment).not.toContain('-->');
    const nestedScript = toPlainText(
      'a <scr<script>x</script>ipt>alert(1)</scr<script>y</script>ipt> b',
    );
    expect(nestedScript.toLowerCase()).not.toContain('<script');
    expect(nestedScript.toLowerCase()).not.toContain('alert(1)');
    expect(nestedScript).toContain('a');
    expect(nestedScript).toContain('b');
  });
});

describe('toPlainText', () => {
  test('keeps the words and drops Markdown syntax', () => {
    const text = toPlainText(
      [
        '# Title',
        '',
        'Some **bold**, *italic*, `code` and [a link](https://example.com/page).',
        '',
        '- one',
        '- two',
        '',
        '11. Paid services',
        '',
        '> quoted',
        '',
        '![alt words](https://example.com/a.png)',
        '',
        '| a | b |',
        '| --- | --- |',
        '| 1 | 2 |',
      ].join('\n'),
    );
    expect(text).toBe(
      'Title\n\nSome bold, italic, code and a link.\n\none\ntwo\n\n11. Paid services\n\nquoted\n\nalt words\n\na · b\n1 · 2',
    );
  });

  test('drops front matter, MDX imports and components, keeping what they show', () => {
    const text = toPlainText(
      [
        '---',
        'title: X',
        '---',
        "import { Steps } from '../_components';",
        '',
        '<Callout type="info" title="Using Commons?">',
        '  A device key.',
        '</Callout>',
        '',
        '<Steps>',
        '1. First',
        '</Steps>',
      ].join('\n'),
    );
    expect(text).toBe('Using Commons?\n\nA device key.\n\n1. First');
  });

  test('turns HTML into paragraphs and decodes entities', () => {
    expect(
      toPlainText(
        '<p>Hello <strong>there</strong> &amp; you</p><p>Next<br>line</p><script>x()</script>',
      ),
    ).toBe('Hello there & you\n\nNext\nline');
  });

  test("reads the prose of the newsroom's article blocks and leaves their layout out", () => {
    const text = toPlainText(
      '```article-callout\n{"eyebrow":"Context","title":"Why","body":"Because **it matters**.","tone":"primary","width":"wide"}\n```',
    );
    expect(text).toBe('Context\nWhy\nBecause it matters.');
  });
});

describe('the small rules', () => {
  test('clipText stays within the limit and marks the cut', () => {
    const clipped = clipText('word '.repeat(100), 50);
    expect(clipped.length).toBeLessThanOrEqual(50);
    expect(clipped.endsWith('…')).toBe(true);
    expect(clipText('short', 50)).toBe('short');
  });

  test('cleanTags trims, dedupes and stops at twelve', () => {
    expect(cleanTags([' a ', 'a', '', 3, 'b'])).toEqual(['a', 'b']);
    expect(cleanTags(Array.from({ length: 30 }, (_, i) => `t${i}`))).toHaveLength(12);
    expect(cleanTags(null)).toEqual([]);
  });

  test('locales: the fifteen, anything else English', () => {
    expect(resolveKnowledgeLocale('ES')).toBe('es');
    expect(resolveKnowledgeLocale('pt-BR')).toBe('en');
    expect(resolveKnowledgeLocale(undefined)).toBe('en');
  });

  test('URLs end in a slash and sit under the locale', () => {
    expect(knowledgeUrl('/help/a', 'en')).toBe('https://oxy.so/help/a/');
    expect(knowledgeUrl('/help/a/', 'es')).toBe('https://oxy.so/es/help/a/');
    expect(knowledgeUrl('/', 'en')).toBe('https://oxy.so/');
    expect(knowledgeUrl('/', 'ca')).toBe('https://oxy.so/ca/');
  });

  test('front matter: scalars, quotes and one-line lists', () => {
    const { data, body } = parseFrontMatter(
      "---\ntitle: 'Don''t stop'\nfeatured: true\norder: 2\ntags: [security, recovery]\nupdated: 2026-12-16\n---\nBody",
    );
    expect(data).toEqual({
      title: "Don't stop",
      featured: true,
      order: 2,
      tags: ['security', 'recovery'],
      updated: '2026-12-16',
    });
    expect(body).toBe('Body');
  });
});
