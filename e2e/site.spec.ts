import { test, expect, type Locator, type Page } from '@playwright/test';

// The website (site/), served by its own Vite server: see playwright.config.ts.
const SITE = process.env.LEVIT_SITE_URL ?? 'http://localhost:5193/levit/';

const panel = (page: Page, name: string) => page.locator(`[data-panel="${name}"]`);
const editor = (page: Page, name: string) => page.locator(`[data-editor="${name}"]`);

test('every page links icons and a manifest that are there', async ({ page, request }) => {
  for (const path of ['', 'ko/guide/', 'ja/docs/']) {
    await page.goto(SITE + path);
    const hrefs = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')
      .evaluateAll((links) => links.map((l) => (l as HTMLLinkElement).href));
    expect(hrefs).toHaveLength(4);
    for (const href of hrefs) {
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
      // The dev server answers a missing file with a page, so check it is not one.
      expect(response.headers()['content-type'], href).not.toContain('text/html');
    }
  }
});

test.describe('landing page', () => {
  test('opens in each language with its title and a working editor', async ({ page }) => {
    for (const [path, lang, title] of [
      ['', 'en', 'Easy to write. Light to develop.'],
      ['ko/', 'ko', '쓰기는 편하게, 개발은 가볍게'],
      ['ja/', 'ja', '書くのは心地よく、開発は軽く。'],
    ]) {
      await page.goto(SITE + path);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('h1')).toHaveText(title);
      await expect(editor(page, 'write').locator('.levit-block').first()).toBeVisible();
    }
  });

  test('Korean pages are set in Pretendard, Japanese pages in Pretendard JP, and English pages load neither', async ({ page }) => {
    const font = (el: Locator) => el.evaluate((e) => getComputedStyle(e).fontFamily);
    for (const [path, family, not] of [
      ['ko/', 'Pretendard Variable', 'Pretendard JP'],
      ['ja/', 'Pretendard JP Variable', 'Pretendard Variable'],
    ]) {
      await page.goto(SITE + path, { waitUntil: 'domcontentloaded' });
      for (const el of [page.locator('h1'), editor(page, 'write').locator('.levit-block').first()]) {
        expect(await font(el), path).toContain(family);
        expect(await font(el), path).not.toContain(not);
      }
    }
    // Words in the other language (the language links) keep that language's fonts.
    await page.goto(SITE + 'ja/', { waitUntil: 'domcontentloaded' });
    const korean = await font(page.locator('.langs a[lang="ko"]'));
    expect(korean.indexOf('Malgun Gothic')).toBeLessThan(korean.indexOf('Hiragino Sans'));
    expect(korean).not.toContain('Pretendard');
    await page.goto(SITE + 'ko/', { waitUntil: 'domcontentloaded' });
    const japanese = await font(page.locator('.langs a[lang="ja"]'));
    expect(japanese.indexOf('Hiragino Sans')).toBeLessThan(japanese.indexOf('Malgun Gothic'));
    expect(japanese).not.toContain('Pretendard');
    // The page's script switches the font on.
    await expect(page.locator('link[data-page-font]')).toHaveAttribute('media', 'all');

    await page.goto(SITE);
    expect(await font(page.locator('h1'))).not.toContain('Pretendard');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Pretendard')))).toBe(false);
  });

  test('Image in the slash menu asks for a URL in a field, inserts it, and the image toolbar sizes it', async ({ page }) => {
    await page.goto(SITE);
    const write = editor(page, 'write');
    await write.locator('.levit-block').first().click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('/image');
    await page.keyboard.press('Enter');
    const field = page.getByRole('textbox', { name: 'Image URL' });
    await expect(field).toBeFocused();
    await field.fill('javascript:alert(1)');
    await field.press('Enter');
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await field.fill('/levit/icon-192.png');
    await field.press('Enter');
    const image = write.locator('figure img');
    await expect(image).toHaveAttribute('src', '/levit/icon-192.png');
    await image.click();
    await page.locator('.levit-image-toolbar').getByRole('button', { name: 'Small' }).click();
    await expect(write.locator('figure')).toHaveAttribute('data-size', 'small');
  });

  test('the dark switch turns the playground dark, with text that stays readable', async ({ page }) => {
    await page.goto(SITE + 'ko/');
    const colors = () =>
      page.evaluate(() => {
        const lum = (c: string) => {
          const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map((v) => Number(v) / 255);
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const style = (sel: string) => getComputedStyle(document.querySelector(sel)!);
        return {
          playground: lum(style('.playground').backgroundColor),
          editor: lum(style('[data-editor="write"]').backgroundColor === 'rgba(0, 0, 0, 0)' ? style('.playground').backgroundColor : style('[data-editor="write"]').backgroundColor),
          text: lum(style('[data-editor="write"] .levit-block').color),
          select: lum(style('[data-menus]').backgroundColor),
        };
      });
    const light = await colors();
    expect(light.playground).toBeGreaterThan(0.9);
    expect(light.text).toBeLessThan(0.2);

    await page.getByRole('checkbox', { name: '다크' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    // The editor fades between themes, so wait for the colors to settle.
    const isDark = (c: Awaited<ReturnType<typeof colors>>) =>
      c.playground < 0.1 && c.editor < 0.1 && c.select < 0.1 && c.text > 0.7;
    await expect.poll(async () => isDark(await colors())).toBe(true);
    // Only the playground: the editors further down the page stay light.
    const preview = await page.evaluate(() => getComputedStyle(document.querySelector('[data-out="preview"]')!).backgroundColor);
    expect(preview).toBe('rgb(255, 255, 255)');

    await page.getByRole('checkbox', { name: '다크' }).uncheck();
    await expect.poll(async () => (await colors()).editor).toBeGreaterThan(0.9);
  });

  test.describe('on a computer set to dark', () => {
    test.use({ colorScheme: 'dark' });
    test('the playground still opens light, with the dark switch off', async ({ page }) => {
      await page.goto(SITE + 'ko/');
      await expect(page.getByRole('checkbox', { name: '다크' })).not.toBeChecked();
      // The editor fades in from transparent, so wait for its color to settle.
      await expect
        .poll(() => page.evaluate(() => getComputedStyle(document.querySelector('[data-editor="write"]')!).backgroundColor))
        .toBe('rgb(255, 255, 255)');
    });
  });

  test('the editor takes typing, and the slash menu follows the chosen menu language', async ({ page }) => {
    await page.goto(SITE);
    const quote = editor(page, 'write').locator('blockquote, .levit-block-blockquote').first();
    await quote.click();
    await page.keyboard.type(' Really.');
    await expect(editor(page, 'write')).toContainText('Really.');

    await page.locator('[data-menus]').selectOption('ja');
    await editor(page, 'write').locator('.levit-block-paragraph').first().click();
    await page.keyboard.press('Enter');
    await page.keyboard.type('/');
    await expect(page.getByRole('option', { name: /見出し1/ })).toBeVisible();
  });

  test('the table toolbar shows over the sample table, in the menu language', async ({ page }) => {
    await page.goto(SITE + 'ko/');
    await editor(page, 'write').locator('td').first().click();
    const bar = page.getByRole('toolbar', { name: '표 도구' });
    await expect(bar).toBeVisible();
    await bar.getByRole('button', { name: '아래에 행 추가' }).click();
    await expect(editor(page, 'write').locator('tr')).toHaveCount(4);

    // One toolbar for each editor on the page, also after the menus are made again.
    const count = await page.locator('.levit-table-toolbar').count();
    await page.locator('[data-menus]').selectOption('ja');
    await editor(page, 'write').locator('td').first().click();
    await expect(page.getByRole('toolbar', { name: '表ツール' })).toBeVisible();
    await expect(page.locator('.levit-table-toolbar')).toHaveCount(count);
  });

  test('AI: improving the sample sentence shows a suggestion to accept', async ({ page }) => {
    await page.goto(SITE);
    await page.getByRole('tab', { name: 'AI' }).click();
    await expect(panel(page, 'ai')).toBeVisible();
    await page.locator('[data-ai="improve"]').click();
    await expect(editor(page, 'ai').locator('ins').first()).toBeVisible();
    await expect.poll(() => editor(page, 'ai').locator('ins').allTextContents().then((t) => t.join(''))).toContain('light');
    await expect(page.locator('[data-ai="stop"]')).toBeDisabled();
    await page.getByRole('button', { name: 'Accept' }).click();
    await expect(editor(page, 'ai').locator('ins, del')).toHaveCount(0);
    await expect(editor(page, 'ai')).toContainText('Our new editor is light and easy to add to any app.');
  });

  test('AI and comment buttons still work after the sample text is deleted', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(SITE);
    for (const tab of ['AI', 'Comments']) {
      await page.getByRole('tab', { name: tab }).click();
      const name = tab === 'AI' ? 'ai' : 'comments';
      await editor(page, name).click();
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.press('Backspace');
      await page.keyboard.type('Short');
    }
    await page.getByRole('tab', { name: 'AI' }).click();
    await page.locator('[data-ai="improve"]').click();
    await expect(editor(page, 'ai').locator('ins').first()).toBeVisible();
    await page.getByRole('tab', { name: 'Comments' }).click();
    await page.locator('[data-comment-add]').click();
    await expect(page.locator('[data-comment-list] > li')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('while an AI answer streams, the other AI buttons wait and Stop works', async ({ page }) => {
    await page.goto(SITE);
    await page.getByRole('tab', { name: 'AI' }).click();
    await page.locator('[data-ai="continue"]').click();
    await expect(page.locator('[data-ai="summarize"]')).toBeDisabled();
    await expect(page.locator('[data-menus]')).toBeDisabled();
    await page.locator('[data-ai="stop"]').click();
    await expect(page.locator('[data-ai="summarize"]')).toBeEnabled();
    await expect(page.locator('[data-ai="stop"]')).toBeDisabled();
    await expect(page.locator('[data-menus]')).toBeEnabled();
  });

  test('Together: what one person types shows up for the other', async ({ page }) => {
    await page.goto(SITE);
    await page.getByRole('tab', { name: 'Together' }).click();
    await editor(page, 'left').locator('.levit-block-paragraph').last().click();
    await page.keyboard.type(' Hi Joon!');
    await expect(editor(page, 'right')).toContainText('Hi Joon!');
  });

  test('Comments: one to start with, and another on the selection', async ({ page }) => {
    await page.goto(SITE);
    await page.getByRole('tab', { name: 'Comments' }).click();
    const items = page.locator('[data-comment-list] > li');
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText('much faster');
    await page.locator('[data-comment-add]').click();
    await expect(items).toHaveCount(2);
    await expect(editor(page, 'comments').locator('.levit-comment')).toHaveCount(2);
    await items.first().getByRole('button', { name: 'Resolve' }).click();
    await expect(items).toHaveCount(1);
  });

  test('the formats line shows the document as Levit, HTML and JSON', async ({ page }) => {
    await page.goto(SITE);
    const input = page.locator('[data-formats-input]');
    await input.fill('# Hello **there**');
    await expect(page.locator('[data-out="preview"] h1')).toHaveText('Hello there');
    await expect(page.locator('[data-out="html"]')).toHaveText('<h1>Hello <strong>there</strong></h1>');
    await expect(page.locator('[data-out="json"]')).toContainText('"heading"');
  });

  test('pasted HTML in the feature band comes out without scripts or handlers', async ({ page }) => {
    await page.goto(SITE);
    const kept = page.locator('[data-paste-out]');
    await expect(kept).toContainText('Hello');
    await expect(kept).not.toContainText('onclick');
    await expect(kept).not.toContainText('script');
    await expect(kept).not.toContainText('javascript:');
  });

  test('a feature switch shows and hides its detail', async ({ page }) => {
    await page.goto(SITE);
    const sw = page.locator('[data-band="2"] .switch');
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('[data-band="2"]')).toHaveClass(/is-on/);
  });
});

test.describe('guide and docs', () => {
  test('docs open with a table of contents that leads to its sections', async ({ page }) => {
    await page.goto(SITE + 'ko/docs/');
    await expect(page.locator('h1')).toHaveText('개발 문서');
    const link = page.locator('.toc a').nth(1);
    const target = decodeURIComponent((await link.getAttribute('href'))!.slice(1));
    await link.click();
    await expect(page.locator(`[id="${target}"]`)).toBeInViewport();
  });

  // The table of contents marks the section being read: the last heading above
  // the line 30% down the window.
  const openDoc = async (page: Page, path: string, width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await page.goto(SITE + path);
    await page.evaluate(() => document.fonts.ready);
  };
  const headingsOf = (page: Page) => page.locator('.prose h2[id], .prose h3[id]');
  const current = (page: Page) => page.locator('.toc a[aria-current]');
  const markedId = async (page: Page) => decodeURIComponent((await current(page).getAttribute('href'))?.slice(1) ?? '');
  const toTop = (heading: Locator) => heading.evaluate((el) => el.scrollIntoView({ block: 'start' }));

  for (const path of ['ko/docs/', 'ko/guide/']) {
    test(`${path}: the table of contents scrolls to keep the marked section in view`, async ({ page }) => {
      await openDoc(page, path, 1280, 600);
      expect(await page.locator('.toc').evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
      const headings = headingsOf(page);

      await toTop(headings.last());
      expect(await headings.last().evaluate((el) => el.getBoundingClientRect().top <= innerHeight * 0.3)).toBe(true);
      const lastId = (await headings.last().getAttribute('id'))!;
      await expect.poll(() => markedId(page)).toBe(lastId);
      await expect(current(page)).toBeInViewport();

      await toTop(headings.first());
      const firstId = (await headings.first().getAttribute('id'))!;
      await expect.poll(() => markedId(page)).toBe(firstId);
      await expect(current(page)).toBeInViewport();
    });
  }

  test('scrolling back up marks the section now being read', async ({ page }) => {
    await openDoc(page, 'ko/docs/', 1280, 600);
    const headings = headingsOf(page);
    const heading = headings.nth(4);
    await toTop(heading);
    await expect.poll(() => markedId(page)).toBe((await heading.getAttribute('id'))!);

    // Back up until this heading sits below the line: the reader is in the one before.
    await page.evaluate(() => window.scrollBy(0, -(innerHeight * 0.3 + 60)));
    const before = await headings.evaluateAll((els) => {
      const line = innerHeight * 0.3;
      return els.filter((el) => el.getBoundingClientRect().top <= line).pop()?.id ?? '';
    });
    expect(before).not.toBe(await heading.getAttribute('id'));
    await expect.poll(() => markedId(page)).toBe(before);
  });

  // Reads the table of contents' scroll position on each frame after the last
  // heading is brought up, until it settles: the steps it went through.
  const tocSteps = (page: Page) =>
    page.evaluate(async () => {
      const toc = document.querySelector<HTMLElement>('.toc')!;
      const last = Array.from(document.querySelectorAll('.prose h2[id], .prose h3[id]')).at(-1)!;
      last.scrollIntoView({ block: 'start' });
      const steps = [toc.scrollTop];
      const until = performance.now() + 1500;
      while (performance.now() < until) {
        await new Promise((r) => requestAnimationFrame(r));
        if (toc.scrollTop !== steps.at(-1)) steps.push(toc.scrollTop);
      }
      return steps;
    });

  test('the table of contents glides to the marked section: faster at first, slowing to rest without passing it', async ({ page }) => {
    await openDoc(page, 'ko/docs/', 1280, 600);
    const steps = await tocSteps(page);
    expect(steps.length).toBeGreaterThan(3);
    const moves = steps.slice(1).map((s, i) => s - steps[i]);
    for (const m of moves) expect(m).toBeGreaterThan(0);
    const fastest = Math.max(...moves);
    expect(moves.indexOf(fastest)).toBeLessThan(moves.length / 2);
    expect(moves.at(-1)!).toBeLessThan(fastest / 4);
    await expect(current(page)).toBeInViewport();
  });

  // Starts the glide toward the last section, waits until the table of
  // contents is on its way, interrupts it with `interrupt`, and returns where it
  // was left and where it is a while later.
  const interruptGlide = (page: Page, interrupt: string) =>
    page.evaluate(async (interrupt) => {
      const toc = document.querySelector<HTMLElement>('.toc')!;
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      Array.from(document.querySelectorAll('.prose h2[id], .prose h3[id]')).at(-1)!.scrollIntoView({ block: 'start' });
      for (let i = 0; i < 60 && toc.scrollTop === 0; i++) await frame();
      if (interrupt === 'wheel') toc.dispatchEvent(new WheelEvent('wheel', { deltaY: -1, bubbles: true }));
      else toc.scrollTop = 5; // as a dragged scrollbar would
      const at = toc.scrollTop;
      for (let i = 0; i < 30; i++) await frame();
      return { at, after: toc.scrollTop };
    }, interrupt);

  for (const interrupt of ['wheel', 'scrollbar']) {
    test(`moving the table of contents by hand (${interrupt}) stops its glide`, async ({ page }) => {
      await openDoc(page, 'ko/docs/', 1280, 600);
      const left = await interruptGlide(page, interrupt);
      expect(left.at).toBeGreaterThan(0);
      // WebKit may round a part-pixel scroll position by one pixel.
      expect(Math.abs(left.after - left.at)).toBeLessThanOrEqual(1);
    });
  }

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('the table of contents moves to the marked section at once', async ({ page }) => {
      await openDoc(page, 'ko/docs/', 1280, 600);
      const steps = await tocSteps(page);
      expect(steps.length).toBe(2);
      await expect(current(page)).toBeInViewport();
    });
  });

  test('on a phone, reading a subsection marks its section, which can be seen', async ({ page }) => {
    await openDoc(page, 'ko/docs/', 390, 800);
    const sub = page.locator('.prose h3[id]').first();
    const section = await sub.evaluate((el) => {
      let prev = el.previousElementSibling;
      while (prev && !(prev.tagName === 'H2' && prev.id)) prev = prev.previousElementSibling;
      return prev?.id ?? '';
    });
    expect(section).not.toBe('');
    await toTop(sub);
    await expect.poll(() => markedId(page)).toBe(section);
    await expect(current(page)).toBeVisible();
  });

  test('a code copy button goes back to its label, even after two quick clicks', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'clipboard permission is a Chromium feature');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(SITE + 'ja/docs/');
    const button = page.locator('.prose pre .code-copy').first();
    await expect(button).toHaveText('コピー');
    await button.dblclick();
    await expect(button).toHaveText('コピーしました');
    await expect(button).toHaveText('コピー', { timeout: 5000 });
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('npm install');
  });

  test('the language links lead to the same page in another language', async ({ page }) => {
    await page.goto(SITE + 'guide/');
    await page.locator('.langs a[hreflang="ja"]').click();
    await expect(page).toHaveURL(SITE + 'ja/guide/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  });
});
