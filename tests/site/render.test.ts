import { describe, it, expect } from 'vitest';
import { renderDoc } from '../../site/lib/render';
import { renderPage } from '../../site/lib/pages';
import { highlight } from '../../site/lib/highlight';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** The text of some HTML, as a reader (or the copy button) gets it. */
const text = (html: string) =>
  html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

describe('renderDoc: a Markdown page for the site', () => {
  const md = [
    '# Using the editor',
    'Levit is **fast**.',
    '## Writing text',
    'Type.',
    '### Line breaks',
    'Shift+Enter.',
    '## 블록과 / 메뉴',
    '```ts\nconst a = 1;\n\nconst b = 2;\n```',
    '## Writing text',
    'Again.',
  ].join('\n\n');

  it('takes the first heading as the title and leaves it out of the body', () => {
    const page = renderDoc(md);
    expect(page.title).toBe('Using the editor');
    expect(page.html).not.toContain('<h1');
    expect(page.html).toContain('<p>Levit is <strong>fast</strong>.</p>');
  });

  it('gives sections ids that work in any language, unique on the page', () => {
    const { html } = renderDoc(md);
    expect(html).toContain('<h2 id="writing-text">Writing text</h2>');
    expect(html).toContain('<h3 id="line-breaks">Line breaks</h3>');
    expect(html).toContain('<h2 id="블록과-메뉴">블록과 / 메뉴</h2>');
    expect(html).toContain('<h2 id="writing-text-2">Writing text</h2>');
  });

  it('lists the sections for the table of contents, with their subsections', () => {
    expect(renderDoc(md).toc).toEqual([
      { id: 'writing-text', text: 'Writing text', children: [{ id: 'line-breaks', text: 'Line breaks' }] },
      { id: '블록과-메뉴', text: '블록과 / 메뉴', children: [] },
      { id: 'writing-text-2', text: 'Writing text', children: [] },
    ]);
  });

  it('keeps code blocks whole, with their language', () => {
    const { html } = renderDoc(md);
    expect(html).toContain('data-language="ts"');
    expect(text(html)).toContain('const a = 1;\n\nconst b = 2;');
  });

  it('keeps ids in order when the body has another top-level heading', () => {
    const { html } = renderDoc('# T\n\n## A\n\n# Again\n\n## B');
    expect(html).toContain('<h2 id="a">A</h2>');
    expect(html).toContain('<h2 id="b">B</h2>');
  });

  it('escapes text, so a page cannot inject markup', () => {
    const { html, toc } = renderDoc('# T\n\n## <img src=x onerror=alert(1)>\n\nUse `<levit-editor>`.');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;levit-editor&gt;');
    expect(toc[0].text).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('code highlighting on the site', () => {
  const code = (language: string, source: string) => renderDoc('```' + language + '\n' + source + '\n```').html;

  it('colors code in each language the docs use, and keeps its text', () => {
    const samples: [string, string][] = [
      ['ts', 'const a: number = 1; // one'],
      ['tsx', 'export function App() { return <Editor value="x" />; }'],
      ['vue', '<template>\n  <LevitEditor v-model="doc" />\n</template>'],
      ['html', '<levit-editor id="a"></levit-editor>'],
      ['css', '.levit { color: red; }'],
      ['json', '{ "type": "paragraph", "n": 1 }'],
      ['bash', 'npm install @yonailab/levit # core'],
    ];
    for (const [language, source] of samples) {
      const html = code(language, source);
      expect(html, language).toMatch(/<span class="hljs-[\w-]+">/);
      expect(text(html), language).toBe(source);
      expect(html, language).toContain(`data-language="${language}"`);
    }
  });

  it('colors the script inside Vue and HTML code too', () => {
    for (const language of ['vue', 'html']) {
      const html = code(language, '<script setup>\nconst doc = ref();\n</script>');
      expect(html, language).toContain('<span class="hljs-keyword">const</span>');
    }
  });

  it('keeps markup in code as text', () => {
    const html = code('html', '<script>alert("x")</script><img src=x onerror=alert(1)>');
    expect(html).not.toMatch(/<script|<img/);
    expect(text(html)).toBe('<script>alert("x")</script><img src=x onerror=alert(1)>');
  });

  it('leaves code with no language, or one it does not know, as plain text', () => {
    expect(code('', 'a < b')).toBe('<pre><code>a &lt; b</code></pre>');
    expect(code('cobol', 'a < b')).toBe('<pre data-language="cobol"><code class="language-cobol">a &lt; b</code></pre>');
  });

  it('colors each code block on its own, and keeps entity text in code as written', () => {
    const { html } = renderDoc('```ts\nconst a = "&amp;";\n```\n\nBetween.\n\n```bash\necho "&lt;" # x\n```');
    const blocks = html.match(/<pre[\s\S]*?<\/pre>/g) ?? [];
    expect(blocks.map((b) => /data-language="(\w+)"/.exec(b)?.[1])).toEqual(['ts', 'bash']);
    expect(text(blocks[0])).toBe('const a = "&amp;";');
    expect(text(blocks[1])).toBe('echo "&lt;" # x');
    expect(html).toContain('<p>Between.</p>');
  });

  it('colors every language the site\'s pages name after a fence', () => {
    const pages = ['en', 'ko', 'ja'].flatMap((lang) => ['guide', 'docs'].map((kind) => readFileSync(resolve(__dirname, `../../site/content/${lang}/${kind}.md`), 'utf8')));
    const languages = new Set(pages.flatMap((md) => [...md.matchAll(/^```([\w+#-]+)/gm)].map((m) => m[1])));
    expect(languages.size).toBeGreaterThan(0);
    for (const language of languages) expect(highlight('x', language), language).not.toBeNull();
    for (const alias of ['js', 'jsx', 'javascript', 'typescript', 'sh', 'shell', 'zsh']) expect(highlight('x', alias), alias).not.toBeNull();
  });

  it('colors the code cards on the landing page', () => {
    const html = renderPage('en', 'landing', { base: '/levit/' });
    // The TypeScript cards; the install card is one plain command.
    const cards = html.match(/<pre class="card"[^>]*data-language="ts"[\s\S]*?<\/pre>/g) ?? [];
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) expect(card).toMatch(/<span class="hljs-[\w-]+">/);
  });
});
