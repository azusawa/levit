import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LANGS, renderPage } from '../../site/lib/pages';
import { strings } from '../../site/lib/strings';
import { samples } from '../../site/src/samples';
import { en, ko, ja } from '../../packages/levit/src/i18n/messages';

const root = resolve(__dirname, '../..');
const version: string = JSON.parse(readFileSync(resolve(root, 'packages/levit/package.json'), 'utf8')).version;
const minor = version.split('.').slice(0, 2).join('.');
const landing = (lang: (typeof LANGS)[number]) => renderPage(lang, 'landing', { base: '/levit/' });
const messages = { en, ko, ja };

// The landing page follows the editor: it names what the editor can do now,
// and nothing on it is a version or a date typed in by hand.
describe('landing page copy keeps up with the editor', () => {
  it('the FAQ gives the version from package.json, and no old version is left', () => {
    for (const lang of LANGS) {
      const html = landing(lang);
      const answer = strings[lang].faq.items.at(-1)!.a;
      expect(answer, lang).toContain('{version}');
      expect(html, lang).toContain(`<p>${answer.replace('{version}', minor)}</p>`);
      expect(html, lang).not.toContain('{version}');
      expect(html, lang).not.toMatch(/\b0\.6\b/);
    }
  });

  it('the footer links to the release notes instead of a fixed release date', () => {
    for (const lang of LANGS) {
      const html = landing(lang);
      expect(html, lang).not.toMatch(/November 2026|11월 10일|11月10日/);
      expect(html, lang).toContain('href="https://github.com/azusawa/levit/releases"');
    }
  });

  it('names the newer features in every language', () => {
    const want = {
      en: [/toggle/i, /callout/i, /find and replace/i, /mention/i, /emoji/i, /move/i, /align/i],
      ko: [/토글/, /콜아웃/, /찾기/, /멘션/, /이모지/, /옮기/, /정렬/],
      ja: [/トグル/, /コールアウト/, /検索/, /メンション/, /絵文字/, /移動|動か/, /揃え/],
    };
    for (const lang of LANGS) {
      const s = strings[lang];
      const copy = [s.hero.lead, s.playground.hints.write, ...s.features.items.map((i) => `${i.sentence} ${i.detail}`)].join(' ');
      for (const pattern of want[lang]) expect(copy, `${lang} ${pattern}`).toMatch(pattern);
    }
  });

  it('the writing demo holds a toggle and a callout, and the samples name no old version', () => {
    for (const lang of LANGS) {
      expect(samples[lang].write, lang).toMatch(/<details[^>]*>\n<summary>/);
      expect(samples[lang].write, lang).toMatch(/^> \[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]$/m);
      expect(JSON.stringify(samples[lang]), lang).not.toMatch(/\b0\.6\b/);
    }
  });

  it('a feature band lists the blocks, toggles and callouts among them, in the page language', () => {
    for (const lang of LANGS) {
      const html = landing(lang);
      for (const key of ['heading1', 'bulletList', 'taskList', 'table', 'codeBlock', 'quote'] as const) {
        expect(html, `${lang} ${key}`).toContain(`<li>${messages[lang][key]}</li>`);
      }
      // The newer blocks stand out.
      for (const key of ['callout', 'toggle'] as const) {
        expect(html, `${lang} ${key}`).toContain(`<li class="is-new">${messages[lang][key]}</li>`);
      }
      expect(html.match(/class="band[ "]/g)?.length, lang).toBe(strings[lang].features.items.length);
    }
  });
});
