import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { COLORS } from '../../src/core/model/colors';

const css = readFileSync(resolve(__dirname, '../../src/ui/theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The variables set in the first block that matches a selector. */
function variablesIn(selector: RegExp): Map<string, string> {
  const block = new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`).exec(css);
  expect(block, String(selector)).not.toBeNull();
  return new Map(Array.from(block![1].matchAll(/(--levit-[\w-]+)\s*:\s*([^;]+);/g), (m) => [m[1], m[2].trim()]));
}

// Sizes and fonts in :root; light colors also on any part marked data-theme="light".
const light = new Map([...variablesIn(/:root/), ...variablesIn(/:root,\s*\[data-theme="light"\]/)]);
const dark = variablesIn(/\[data-theme="dark"\]/);
const autoDark = variablesIn(/:root:not\(\[data-theme="light"\]\)/);

/** The WCAG contrast ratio of two #rrggbb colors. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** A color seen through: #rrggbb at some opacity laid over a #rrggbb one. */
function tint(hex: string, alpha: number, bg: string): string {
  const channel = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const mixed = [0, 1, 2].map((i) => Math.round(channel(hex, i) * alpha + channel(bg, i) * (1 - alpha)));
  return '#' + mixed.map((c) => c.toString(16).padStart(2, '0')).join('');
}

/** A see-through rgba() color laid over a #rrggbb one, as the #rrggbb seen. */
function over(rgba: string, bg: string): string {
  const [r, g, b, a] = rgba.match(/[\d.]+/g)!.map(Number);
  return tint('#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join(''), a, bg);
}

/** A background that may be see-through, as seen over the editor. */
function seen(color: string, bg: string): string {
  return color.startsWith('rgba') ? over(color, bg) : color;
}

const PICKED = ['gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'];
// Each callout kind and the picked color it is drawn in, as theme.css sets them.
const CALLOUTS: [string, string][] = [
  ['note', /\.levit-block-callout_block\s*\{\s*--_callout-color:\s*var\(--levit-color-(\w+)\)/.exec(css)![1]],
  ...Array.from(
    css.matchAll(/\.levit-block-callout_block\[data-kind="(\w+)"\]\s*\{\s*--_callout-color:\s*var\(--levit-color-(\w+)\)/g),
    (m): [string, string] => [m[1], m[2]],
  ),
];
// How much of its color a callout lays over the editor.
const calloutAlpha = Number(/color-mix\(in srgb, var\(--_callout-color\) (\d+)%, transparent\)/.exec(css)![1]) / 100;

/** Every text color over the background it sits on, in one theme. */
function textOnBackgrounds(theme: Map<string, string>): [string, string, string][] {
  const v = (name: string) => theme.get(`--levit-${name}`)!;
  const bg = v('bg');
  const pairs: [string, string, string][] = [
    ['text on surface', v('text'), v('surface')],
    ['code', v('code-text'), v('code-bg')],
    ['text in a comment', v('text'), seen(v('comment-bg'), bg)],
    ['text in the comment at the caret', v('text'), seen(v('comment-active-bg'), bg)],
    ['text in a search match', v('text'), seen(v('search-match'), bg)],
    ['text in the current search match', v('text'), seen(v('search-current'), bg)],
    ['selected text', v('text'), seen(v('selection'), bg)],
    ['suggested insertion', v('suggestion-insert-text'), seen(v('suggestion-insert-bg'), bg)],
    ['suggested deletion', v('suggestion-delete-text'), bg],
  ];
  // A writer can give text any picked color, and lay it on any picked
  // background, a highlight, or put it in a callout.
  const backgrounds: [string, string][] = [
    ['the editor', bg],
    ['a highlight', seen(v('highlight'), bg)],
    ...PICKED.map((color): [string, string] => [`${color} background`, v(`bg-${color}`)]),
    ...CALLOUTS.map(([kind, color]): [string, string] => [`a ${kind} callout`, tint(v(`color-${color}`), calloutAlpha, bg)]),
  ];
  for (const [where, under] of backgrounds) {
    pairs.push([`text on ${where}`, v('text'), under]);
    for (const color of PICKED) pairs.push([`${color} text on ${where}`, v(`color-${color}`), under]);
  }
  for (const [kind, color] of CALLOUTS) {
    const callout = tint(v(`color-${color}`), calloutAlpha, bg);
    pairs.push([`a link in a ${kind} callout`, v('primary'), callout]);
    pairs.push([`a mention in a ${kind} callout`, v('mention-text'), callout]);
  }
  return pairs;
}

describe('theme variables', () => {
  it('every variable used is defined in :root', () => {
    const used = new Set(Array.from(css.matchAll(/var\((--levit-[\w-]+)/g), (m) => m[1]));
    for (const name of used) expect(light.has(name), name).toBe(true);
  });

  it('dark mode sets every color that light mode sets, both ways of turning it on', () => {
    const colors = Array.from(light.keys()).filter((name) => /^(#|rgb|hsl)/.test(light.get(name)!));
    for (const name of colors) {
      expect(dark.has(name), `[data-theme="dark"] ${name}`).toBe(true);
      expect(autoDark.has(name), `prefers-color-scheme ${name}`).toBe(true);
    }
  });

  it('both ways of turning dark mode on give the same colors', () => {
    expect(Object.fromEntries(autoDark)).toEqual(Object.fromEntries(dark));
  });

  it('links and other text in the primary color are readable on the editor, light and dark (WCAG AA)', () => {
    for (const [name, theme] of [['light', light], ['dark', dark], ['prefers-color-scheme dark', autoDark]] as const) {
      const bg = theme.get('--levit-bg')!;
      expect(contrast(theme.get('--levit-primary')!, bg), `${name} primary on bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.get('--levit-text-muted')!, bg), `${name} muted text on bg`).toBeGreaterThanOrEqual(4.5);
      // The check mark in a done task: a graphic, so 3:1.
      expect(contrast(theme.get('--levit-on-primary')!, theme.get('--levit-primary')!), `${name} on-primary`).toBeGreaterThanOrEqual(3);
    }
  });

  it('a mention is readable on its tint, light and dark (WCAG AA)', () => {
    for (const [name, theme] of [['light', light], ['dark', dark], ['prefers-color-scheme dark', autoDark]] as const) {
      const tint = over(theme.get('--levit-mention-bg')!, theme.get('--levit-bg')!);
      expect(contrast(theme.get('--levit-mention-text')!, tint), `${name} mention`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('text in every color is readable on every background, light and dark (WCAG AA)', () => {
    expect(CALLOUTS.map(([kind]) => kind)).toEqual(['note', 'tip', 'important', 'warning', 'caution']);
    const themes = [['light', light], ['dark', dark], ['prefers-color-scheme dark', autoDark]] as const;
    const unreadable = themes.flatMap(([name, theme]) => textOnBackgrounds(theme)
      .map(([what, fg, bg]) => [what, contrast(fg, bg)] as const)
      .filter(([, ratio]) => !(ratio >= 4.5))
      .map(([what, ratio]) => `${name}: ${what}: ${ratio.toFixed(2)}`));
    expect(unreadable).toEqual([]);
  });

  it('the mark of each callout stands out from its tint, light and dark (3:1, a graphic)', () => {
    for (const [name, theme] of [['light', light], ['dark', dark], ['prefers-color-scheme dark', autoDark]] as const) {
      for (const [kind, color] of CALLOUTS) {
        const mark = theme.get(`--levit-color-${color}`)!;
        const callout = tint(mark, calloutAlpha, theme.get('--levit-bg')!);
        expect(contrast(mark, callout), `${name} ${kind} mark`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('the light colors in colors.ts, used where theme.css is not loaded, are the theme\'s', () => {
    for (const color of COLORS) {
      expect(color.text, `${color.name} text`).toBe(light.get(`--levit-color-${color.name}`));
      expect(color.background, `${color.name} background`).toBe(light.get(`--levit-bg-${color.name}`));
    }
  });

  it('colors are only written in variables, so a theme can change all of them', () => {
    const rules = css
      .replace(/:root\s*\{[^}]*\}/, '')
      .replace(/:root,\s*\[data-theme="light"\]\s*\{[^}]*\}/, '')
      .replace(/\[data-theme="dark"\]\s*\{[^}]*\}/, '')
      .replace(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{[^}]*\}\s*\}/, '');
    const hardcoded = rules.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi) ?? [];
    expect(hardcoded).toEqual([]);
  });
});

describe('tables', () => {
  it('draws cell borders, header cells and lets a wide table scroll', () => {
    expect(css).toMatch(/\.levit-table\s*\{[^}]*overflow-x:\s*auto/);
    expect(css).toMatch(/\.levit-block-table_cell\s*\{[^}]*border:[^;]*var\(--levit-border\)/);
    expect(css).toMatch(/th\.levit-block-table_cell\s*\{[^}]*background[^;]*var\(--levit-surface\)/);
  });
});

describe('table toolbar', () => {
  it('floats over the page in the menu colors, like the image toolbar', () => {
    expect(css).toMatch(/\.levit-table-toolbar,\s*\.levit-image-toolbar\s*\{[^}]*position:\s*absolute[^}]*background-color:\s*var\(--levit-surface\)/);
  });

  it('draws its icons in the text color and marks the header button when on', () => {
    expect(css).toMatch(/\.levit-table-toolbar-btn svg\s*\{[^}]*stroke:\s*currentColor/);
    expect(css).toMatch(/\.levit-table-toolbar-btn\[aria-pressed="true"\]\s*\{[^}]*var\(--levit-primary\)/);
  });

  it('shows which button has keyboard focus', () => {
    expect(css).toMatch(/\.levit-table-toolbar-btn:focus-visible\s*\{[^}]*outline:[^;]*var\(--levit-primary\)/);
  });
});

describe('table size grid', () => {
  it('floats like the menus', () => {
    expect(css).toMatch(/\.levit-table-picker\s*\{[^}]*position:\s*absolute[^}]*background-color:\s*var\(--levit-surface\)/);
  });

  it('lays the cells out in the columns of the grid and fills the chosen ones', () => {
    expect(css).toMatch(/\.levit-table-picker-grid\s*\{[^}]*display:\s*grid/);
    expect(css).toMatch(/\.levit-table-picker-cell\.is-on\s*\{[^}]*var\(--levit-primary\)/);
  });
});

describe('table toolbar room', () => {
  const px = (re: RegExp) => Number(re.exec(css)![1]);

  it('tables in an editable editor with the toolbar keep room above for it, set by a variable', () => {
    expect(css).toMatch(/:where\(\.levit-has-table-toolbar\[contenteditable="true"\]\)\s+\.levit-table\s*\{[^}]*margin-top:\s*var\(--levit-table-toolbar-room\)/);
  });

  it('the room fits the toolbar and the 6px gap under it', () => {
    const button = px(/\.levit-table-toolbar-btn\s*\{[^}]*height:\s*(\d+)px/);
    const padding = px(/\.levit-image-toolbar\s*\{[^}]*padding:\s*(\d+)px/);
    const border = px(/\.levit-image-toolbar\s*\{[^}]*border:\s*(\d+)px/);
    const room = parseFloat(light.get('--levit-table-toolbar-room')!);
    expect(room).toBeGreaterThanOrEqual(button + 2 * padding + 2 * border + 6);
  });
});

describe('table add buttons', () => {
  it('are thin bars that float like the toolbar', () => {
    expect(css).toMatch(/\.levit-table-add-row,\s*\.levit-table-add-column\s*\{[^}]*position:\s*absolute/);
    expect(css).toMatch(/\.levit-table-add-row\s*\{[^}]*height:\s*14px/);
    expect(css).toMatch(/\.levit-table-add-column\s*\{[^}]*width:\s*14px/);
  });

  it('tables keep room below for the row button, the last table too, and right for the column button', () => {
    expect(css).toMatch(/:where\(\.levit-has-table-toolbar\[contenteditable="true"\]\)\s+\.levit-table\s*\{[^}]*margin-bottom:\s*16px/);
    expect(css).toMatch(/:where\(\.levit-has-table-toolbar\[contenteditable="true"\]\)\s+\.levit-table\s*\{[^}]*margin-right:\s*16px/);
    const last = css.indexOf('.levit-table:last-child');
    const lastRoom = css.search(/:where\(\.levit-has-table-toolbar\[contenteditable="true"\]\)\s+\.levit-table:last-child\s*\{[^}]*margin-bottom:\s*16px/);
    expect(lastRoom).toBeGreaterThan(last);
  });
});

describe('the stylesheet styles only Levit', () => {
  /** Every selector of every rule, with at-rules opened and keyframes left out. */
  const selectors = Array.from(
    css
      .replace(/@(?:-webkit-)?keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '')
      .replace(/@font-face\s*\{[^}]*\}/g, '')
      .replace(/@[a-z-]+[^{;]*\{/g, '')
      .matchAll(/([^{}]+)\{[^}]*\}/g),
    (m) => m[1].split(',').map((s) => s.trim())
  ).flat();

  it('every rule is scoped to a Levit class, so links and bold text elsewhere on the page keep their look', () => {
    const theme = /^(:root|\[data-theme(="\w+")?\]|:root:not\(\[data-theme="\w+"\]\))$/;
    const scoped = /\.levit-[\w-]+|(^|[\s>+~])levit-editor\b/;
    expect(selectors.filter((s) => !theme.test(s) && !scoped.test(s))).toEqual([]);
  });

  it('the scoping test catches what is not scoped', () => {
    const theme = /^(:root|\[data-theme(="\w+")?\]|:root:not\(\[data-theme="\w+"\]\))$/;
    const scoped = /\.levit-[\w-]+|(^|[\s>+~])levit-editor\b/;
    for (const s of [':root a', '[data-theme] strong', 'a[href*=levit]', 'a']) expect(theme.test(s) || scoped.test(s), s).toBe(false);
  });

  it('leaves marks that bring their own class, like a plugin mention, to their own styles', () => {
    for (const tag of ['strong', 'em', 'u', 's', 'a', 'a:hover']) {
      const [el, state = ''] = tag.split(':');
      expect(selectors, tag).toContain(`.levit-editor-root ${el}:not([class])${state ? ':' + state : ''}`);
    }
  });
});

describe('the line color row of the palette', () => {
  it('draws the swatches with a thick line, and shows the hover with the background, as the line is the color', () => {
    expect(css).toMatch(/\.levit-color-row-border \.levit-color-swatch\s*\{[^}]*border-width:\s*3px/);
    expect(css).toMatch(/\.levit-color-row-border \.levit-color-swatch:hover\s*\{[^}]*background-color:\s*var\(--levit-border\)/);
  });

  it('draws image sizes and alignments, and the selected image with an outline and no caret', async () => {
    const { IMAGE_WIDTHS } = await import('../../src/core/model/image');
    for (const [size, width] of Object.entries(IMAGE_WIDTHS)) {
      expect(css).toMatch(new RegExp(`figure\\.levit-block-image\\[data-size="${size}"\\] img\\s*\\{[^}]*width:\\s*${width}`));
    }
    expect(css).toMatch(/figure\.levit-block-image\[data-align="center"\]\s*\{[^}]*text-align:\s*center/);
    expect(css).toMatch(/figure\.levit-block-image\[data-align="right"\]\s*\{[^}]*text-align:\s*right/);
    expect(css).toMatch(/figure\.levit-block-image\[data-selected\] img\s*\{[^}]*outline:\s*2px solid var\(--levit-primary\)/);
    expect(css).toMatch(/\.levit-editor-root\.levit-image-selected\s*\{[^}]*caret-color:\s*transparent/);
  });

  it('floats the image URL field like the menus, with the field and its button in a row', () => {
    expect(css).toMatch(/\.levit-image-url\s*\{[^}]*position:\s*absolute[^}]*background-color:\s*var\(--levit-surface\)/);
    expect(css).toMatch(/\.levit-image-url\s*\{[^}]*gap:/);
  });
});

describe('search panel', () => {
  it('floats over the page in the menu colors and hides when closed', () => {
    expect(css).toMatch(/\.levit-search\s*\{[^}]*position:\s*absolute[^}]*background-color:\s*var\(--levit-surface\)/);
    expect(css).toMatch(/\.levit-search\[hidden\],\s*\.levit-search-row\[hidden\],\s*\.levit-search-btn\[hidden\]\s*\{[^}]*display:\s*none/);
  });

  it('paints the matches, and the current one more strongly, in theme colors', () => {
    expect(css).toMatch(/\.levit-editor-root ::highlight\(levit-search\)\s*\{[^}]*background-color:\s*var\(--levit-search-match\)/);
    expect(css).toMatch(/\.levit-editor-root ::highlight\(levit-search-current\)\s*\{[^}]*background-color:\s*var\(--levit-search-current\)/);
    for (const theme of [light, dark, autoDark]) {
      expect(theme.has('--levit-search-match')).toBe(true);
      expect(theme.has('--levit-search-current')).toBe(true);
    }
  });

  it('marks the match case button when it is on, and shows keyboard focus', () => {
    expect(css).toMatch(/\.levit-search-btn\[aria-pressed="true"\]\s*\{[^}]*var\(--levit-primary\)/);
    expect(css).toMatch(/\.levit-search-btn:focus-visible[^{]*\{[^}]*outline/);
  });
});

describe('autocomplete popups and mentions', () => {
  it('the slash menu and the "@" and ":" popups look alike, float in the menu colors and use the editor font', () => {
    expect(css).toMatch(/\.levit-slash-menu,\s*\.levit-autocomplete-menu\s*\{[^}]*position:\s*absolute[^}]*background-color:\s*var\(--levit-surface\)/);
    expect(css).toMatch(/\.levit-slash-menu,\s*\.levit-autocomplete-menu\s*\{[^}]*font-family:\s*var\(--levit-font-sans\)/);
    expect(css).toMatch(/\.levit-autocomplete-item\.is-active,\s*\.levit-autocomplete-item:hover\s*\{[^}]*background-color/);
  });

  it('draws a mention in theme colors, light and dark', () => {
    expect(css).toMatch(/\.levit-mention\s*\{[^}]*background:\s*var\(--levit-mention-bg\)[^}]*color:\s*var\(--levit-mention-text\)/);
  });
});
