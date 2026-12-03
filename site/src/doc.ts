// The guide and docs pages: copy buttons on code and the section being read
// marked in the table of contents.
import '@yonailab/levit/levit.css';
import { strings, type Lang } from '../lib/strings';
import { createGlide } from './glide';
import { setUpPage } from './page';
import './site.css';

const s = strings[(document.documentElement.lang || 'en') as Lang] ?? strings.en;

// A copy button on every code block; setUpPage gives it its behaviour.
for (const pre of document.querySelectorAll<HTMLPreElement>('.prose pre')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'code-copy';
  button.textContent = s.hero.copy;
  button.dataset.copy = pre.querySelector('code')?.textContent ?? '';
  button.dataset.copied = s.hero.copied;
  pre.append(button);
}

setUpPage();

/** The line, as a share of the window's height, that a heading passes when its
 * section becomes the one being read. */
const READING_LINE = 0.3;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const toc = document.querySelector<HTMLElement>('.toc');
const glide = toc && createGlide(toc, () => reducedMotion.matches);

/** Scrolls the table of contents, and only it, to bring a link that is out of
 * sight (or will be, where the table of contents is gliding to) back to the
 * middle of what can be seen of it. The page itself does not move. */
function keepInToc(link: HTMLElement) {
  if (!toc || !glide) return;
  const box = toc.getBoundingClientRect();
  const top = Math.max(box.top, 0);
  const bottom = Math.min(box.bottom, innerHeight);
  const ahead = glide.destination() - toc.scrollTop;
  const item = link.getBoundingClientRect();
  const itemTop = item.top - ahead;
  if (itemTop >= top && itemTop + item.height <= bottom) return;
  glide.to(toc.scrollTop + item.top - top - (bottom - top - item.height) / 2);
}

const links = new Map<string, HTMLAnchorElement>();
for (const a of document.querySelectorAll<HTMLAnchorElement>('.toc a')) links.set(decodeURIComponent(a.hash.slice(1)), a);
const headings = Array.from(document.querySelectorAll<HTMLElement>('.prose h2[id], .prose h3[id]'));

/** The link of the section being read: the last heading above the reading
 * line. Headings whose link is hidden (subsections on narrow screens) give way
 * to their section. */
function readingLink(): HTMLAnchorElement | undefined {
  const line = innerHeight * READING_LINE;
  const heading = headings
    .filter((h) => links.get(h.id)?.getClientRects().length && h.getBoundingClientRect().top <= line)
    .at(-1);
  return heading && links.get(heading.id);
}

let marked: HTMLAnchorElement | undefined;
let pending = false;
function markReading() {
  pending = false;
  const link = readingLink();
  if (link === marked) return;
  marked?.removeAttribute('aria-current');
  marked = link;
  if (!link) return;
  link.setAttribute('aria-current', 'location');
  keepInToc(link);
}
function scheduleMark() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(markReading);
}
addEventListener('scroll', scheduleMark, { passive: true });
addEventListener('resize', scheduleMark);
markReading();
