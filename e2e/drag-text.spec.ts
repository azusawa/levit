import { test, expect, type Page } from '@playwright/test';

type Block = { type: string; content: { text: string; marks?: { type: string }[] }[] };

const blocks = (page: Page): Promise<Block[]> => page.evaluate(() => (window as any).editor.getJSON().blocks);
const texts = async (page: Page) => (await blocks(page)).map((b) => b.content.map((c) => c.text).join(''));

const COPY_KEY = process.platform === 'darwin' ? 'Alt' : 'Control';

const PRESS_MS = 400;

async function setDoc(page: Page, content: Block[]) {
  await page.evaluate((b) => (window as any).editor.setJSON({ version: 1, blocks: b }), content);
}

const paragraph = (text: string): Block => ({ type: 'paragraph', content: [{ text }] });

/** Selects from an offset in one block to an offset in another (or the same) one. */
async function select(page: Page, from: [number, number], to: [number, number]) {
  await page.evaluate(([a, h]) => {
    const ed = (window as any).editor;
    const at = ([i, offset]: number[]) => ({ blockId: ed.getJSON().blocks[i].id, offset });
    ed.focus();
    ed.dispatch(ed.state.tr.setSelection({ anchor: at(a), head: at(h), isCollapsed: false }));
  }, [from, to]);
}

/** The screen point of an offset in a block's text. */
function pointOf(page: Page, block: number, offset: number) {
  return page.evaluate(([i, o]) => {
    const walker = document.createTreeWalker(document.querySelectorAll('#editor [data-block-id]')[i], NodeFilter.SHOW_TEXT);
    let left = o;
    let node = walker.nextNode()!;
    while (left > node.nodeValue!.length) {
      left -= node.nodeValue!.length;
      node = walker.nextNode()!;
    }
    const range = document.createRange();
    range.setStart(node, left);
    range.setEnd(node, left);
    const rect = range.getBoundingClientRect();
    return { x: rect.left, y: rect.top + rect.height / 2 };
  }, [block, offset]);
}

/** Drags with the real mouse from one text position to another. */
async function drag(page: Page, from: [number, number], to: [number, number], key?: string) {
  const start = await pointOf(page, ...from);
  const end = await pointOf(page, ...to);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  // Chrome and Safari on a Mac drag text only after a short press; a quick move selects.
  await page.waitForTimeout(PRESS_MS);
  await page.mouse.move(start.x + 12, start.y + 4, { steps: 4 });
  if (key) await page.keyboard.down(key);
  await page.mouse.move(end.x, end.y, { steps: 8 });
  await page.mouse.move(end.x, end.y);
  await page.mouse.up();
  if (key) await page.keyboard.up(key);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/e2e/fixture.html');
  await page.waitForFunction(() => (window as any).editorReady);
});

test('dragging selected text moves it, keeps it selected and undoes in one step', async ({ page }) => {
  await setDoc(page, [
    { type: 'paragraph', content: [{ text: 'one ' }, { text: 'bold ', marks: [{ type: 'bold' }] }, { text: 'two' }] },
    paragraph('left right'),
  ]);
  await select(page, [0, 4], [0, 9]);
  await drag(page, [0, 6], [1, 5]);
  await expect.poll(() => texts(page)).toEqual(['one two', 'left bold right']);
  expect((await blocks(page))[1].content[1]).toMatchObject({ text: 'bold ', marks: [{ type: 'bold' }] });
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('bold ');
  await expect(page.locator('#editor [data-block-id]').nth(1)).toHaveText('left bold right');

  await page.evaluate(() => (window as any).editor.undo());
  expect(await texts(page)).toEqual(['one bold two', 'left right']);
});

test('dragging text inside its own line moves it', async ({ page }) => {
  await setDoc(page, [paragraph('one two three')]);
  await select(page, [0, 0], [0, 4]);
  await drag(page, [0, 2], [0, 8]);
  await expect.poll(() => texts(page)).toEqual(['two one three']);
});

test('dragging a selection over several blocks moves them', async ({ page }) => {
  await setDoc(page, [paragraph('first'), paragraph('second'), paragraph('last')]);
  await select(page, [0, 0], [1, 6]);
  await drag(page, [0, 2], [2, 4]);
  await expect.poll(() => texts(page)).toEqual(['', 'lastfirst', 'second']);
});

test('holding the copy key copies the text', async ({ page }) => {
  await setDoc(page, [paragraph('one two'), paragraph('left right')]);
  await select(page, [0, 0], [0, 4]);
  await drag(page, [0, 2], [1, 5], COPY_KEY);
  await expect.poll(() => texts(page)).toEqual(['one two', 'left one right']);
});

test('dropping text on itself changes nothing', async ({ page }) => {
  await setDoc(page, [paragraph('one two three')]);
  await select(page, [0, 0], [0, 7]);
  await drag(page, [0, 1], [0, 5]);
  await page.waitForTimeout(100);
  expect(await texts(page)).toEqual(['one two three']);
});
