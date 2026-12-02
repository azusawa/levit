// Colors code on the site when the pages are built, so no highlighter runs
// in the visitor's browser. Only the languages the site shows are loaded.
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('css', css);
// Script inside HTML and Vue code is colored as JavaScript.
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('xml', xml);

/** The site's language names, as written after a fence, to highlight.js's. */
const LANGUAGES: Record<string, string> = {
  bash: 'bash',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  css: 'css',
  json: 'json',
  ts: 'typescript',
  tsx: 'typescript',
  typescript: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  javascript: 'javascript',
  html: 'xml',
  vue: 'xml',
};

/**
 * Code as HTML with highlight.js classes, escaped by highlight.js; null for a
 * language the site does not color.
 */
export function highlight(code: string, language: string): string | null {
  const name = LANGUAGES[language];
  return name ? hljs.highlight(code, { language: name, ignoreIllegals: true }).value : null;
}

/** The text of code that documentToHTML escaped. */
export function unescapeCode(html: string): string {
  return html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}
