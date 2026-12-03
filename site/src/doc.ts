// The guide and docs pages: copy buttons on code and the section being read
// marked in the table of contents.
import '@yonailab/levit/levit.css';
import { strings, type Lang } from '../lib/strings';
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

/** Scrolls the table of contents, and only it, to bring a link that has gone
 * out of its view back to the middle. The page itself does not move. */
function keepInToc(link: HTMLElement) {
  const toc = link.closest<HTMLElement>('.toc');
  if (!toc) return;
  const box = toc.getBoundingClientRect();
  const item = link.getBoundingClientRect();
  if (item.top >= box.top && item.bottom <= box.bottom) return;
  toc.scrollTop += item.top - box.top - (box.height - item.height) / 2;
}

const links = new Map<string, HTMLAnchorElement>();
for (const a of document.querySelectorAll<HTMLAnchorElement>('.toc a')) links.set(decodeURIComponent(a.hash.slice(1)), a);
const headings = Array.from(document.querySelectorAll<HTMLElement>('.prose h2[id], .prose h3[id]'));
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const a of links.values()) a.removeAttribute('aria-current');
      const link = links.get(entry.target.id);
      if (!link) continue;
      link.setAttribute('aria-current', 'location');
      keepInToc(link);
    }
  },
  { rootMargin: '0px 0px -70% 0px' }
);
headings.forEach((h) => observer.observe(h));
