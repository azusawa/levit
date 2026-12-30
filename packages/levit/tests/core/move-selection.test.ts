import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LevitEditor } from '../../src/core/editor';
import { getBlockText } from '../../src/core/model/document';
import { createCell } from '../../src/core/model/table';
import type { BlockNode, EditorPosition } from '../../src/core/model/types';

let container: HTMLDivElement;
let editor: LevitEditor;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(() => {
  editor.destroy();
  container.remove();
});

function setup(blocks: Partial<BlockNode>[]) {
  editor = new LevitEditor({
    element: container,
    initialContent: { version: 1, blocks: blocks.map((b, i) => ({ id: `b${i}`, type: 'paragraph', content: [{ text: '' }], ...b })) },
  });
}

const p = (text: string, extra: Partial<BlockNode> = {}): Partial<BlockNode> => ({ content: [{ text }], ...extra });
const at = (blockId: string, offset: number): EditorPosition => ({ blockId, offset });
const texts = () => editor.state.doc.blocks.map((b) => getBlockText(b));
const summary = () => editor.state.doc.blocks.map((b) => [b.type, getBlockText(b)]);
const selectedText = () => {
  const { anchor, head } = editor.state.selection;
  const block = editor.state.doc.blocks.find((b) => b.id === anchor.blockId)!;
  return anchor.blockId === head.blockId ? getBlockText(block).slice(anchor.offset, head.offset) : null;
};

function select(anchor: EditorPosition, head: EditorPosition) {
  editor.dispatch(editor.state.tr.setSelection({ anchor, head, isCollapsed: false }));
}

const move = (to: EditorPosition) => editor.chain().moveSelection(to).run();

describe('moveSelection', () => {
  it('moves text forward in its block and keeps it selected', () => {
    setup([p('one two three')]);
    select(at('b0', 0), at('b0', 4));
    move(at('b0', 8));
    expect(texts()).toEqual(['two one three']);
    expect(selectedText()).toBe('one ');
  });

  it('moves text back in its block, also when it was selected backwards', () => {
    setup([p('one two three')]);
    select(at('b0', 13), at('b0', 8));
    move(at('b0', 0));
    expect(texts()).toEqual(['threeone two ']);
    expect(selectedText()).toBe('three');
  });

  it('moves text to another block with its marks', () => {
    setup([{ content: [{ text: 'a' }, { text: 'bold', marks: [{ type: 'bold' }] }] }, p('xy')]);
    select(at('b0', 1), at('b0', 5));
    move(at('b1', 1));
    expect(texts()).toEqual(['a', 'xboldy']);
    expect(editor.state.doc.blocks[1].content[1]).toEqual({ text: 'bold', marks: [{ type: 'bold' }] });
    expect(selectedText()).toBe('bold');
  });

  it('keeps a comment on the moved text', () => {
    const marks = [{ type: 'comment', attrs: { ids: ['c1'] } }];
    setup([{ content: [{ text: 'a' }, { text: 'note', marks }] }, p('xy')]);
    const before = editor.state.doc.blocks[0].content[1].marks;
    select(at('b0', 1), at('b0', 5));
    move(at('b1', 2));
    expect(editor.state.doc.blocks[1].content[1].marks).toEqual(before);
  });

  it('moves several blocks into the end of the block they end in', () => {
    setup([p('ab'), p('mid', { type: 'heading', attrs: { level: 2 } }), p('cdef')]);
    select(at('b0', 1), at('b2', 1));
    move(at('b2', 3));
    expect(summary()).toEqual([['paragraph', 'adeb'], ['heading', 'mid'], ['paragraph', 'cf']]);
  });

  it('moves several blocks up and down', () => {
    setup([p('top'), p('ab'), p('cd'), p('end')]);
    select(at('b1', 1), at('b2', 1));
    move(at('b3', 3));
    expect(texts()).toEqual(['top', 'ad', 'endb', 'c']);
    editor.undo();
    select(at('b1', 1), at('b2', 1));
    move(at('b0', 0));
    expect(texts()).toEqual(['b', 'ctop', 'ad', 'end']);
  });

  it('does nothing when dropped on the selection itself or at its edges', () => {
    setup([p('abc'), p('def')]);
    const before = editor.state.doc;
    select(at('b0', 1), at('b1', 2));
    for (const to of [at('b0', 1), at('b0', 2), at('b1', 0), at('b1', 2)]) move(to);
    expect(editor.state.doc).toEqual(before);
    expect(editor.undo()).toBe(false);
  });

  it('does nothing without a selection, or for a place that does not exist', () => {
    setup([p('abc'), p('def')]);
    const before = editor.state.doc;
    move(at('b1', 1));
    select(at('b0', 0), at('b0', 2));
    move(at('gone', 0));
    expect(editor.state.doc).toEqual(before);
    expect(editor.undo()).toBe(false);
  });

  it('is one undo step', () => {
    setup([p('ab'), p('cd')]);
    select(at('b0', 0), at('b0', 1));
    move(at('b1', 1));
    expect(texts()).toEqual(['b', 'cad']);
    editor.undo();
    expect(texts()).toEqual(['ab', 'cd']);
    expect(editor.undo()).toBe(false);
  });

  it('goes into a code block as plain text', () => {
    setup([{ content: [{ text: 'let', marks: [{ type: 'bold' }] }] }, p('x', { type: 'heading', attrs: { level: 1 } }), p('()', { type: 'code_block' })]);
    select(at('b0', 0), at('b1', 1));
    move(at('b2', 1));
    expect(summary()).toEqual([['paragraph', ''], ['code_block', '(let\nx)']]);
    expect(editor.state.doc.blocks[1].content.every((n) => !n.marks?.length)).toBe(true);
  });

  it('goes after an image it is dropped on', () => {
    setup([p('abc'), { type: 'image', attrs: { src: 'https://a.test/i.png' }, content: [] }, p('z')]);
    select(at('b0', 0), at('b0', 1));
    move(at('b1', 0));
    expect(summary().map(([type, text]) => `${type}:${text}`)).toEqual(['paragraph:bc', 'image:', 'paragraph:a', 'paragraph:z']);
  });

  it('changes nothing when an image would be lost in a cell or a code block', () => {
    const image = { type: 'image', attrs: { src: 'https://a.test/i.png' }, content: [] };
    const cell = { ...createCell('t', 'r', false), id: 'b3', content: [{ text: 'cell' }] };
    setup([p('ab'), image, p('cd'), cell, p('()', { type: 'code_block' })]);
    const before = summary();
    select(at('b0', 0), at('b2', 1));
    move(at('b3', 2));
    expect(summary()).toEqual(before);
    move(at('b4', 1));
    expect(summary()).toEqual(before);
  });

  it('takes a place past the end of a block as its end', () => {
    setup([p('ab'), p('cd')]);
    select(at('b0', 0), at('b0', 1));
    move(at('b1', 99));
    expect(texts()).toEqual(['b', 'cda']);
    expect(selectedText()).toBe('a');
    expect(editor.state.selection.head.offset).toBe(3);
  });

  it('moves text between table cells without changing the table', () => {
    const cells = ['ab', 'cd'].map((text, i) => ({ ...createCell('t', 'r', false), id: `b${i}`, content: [{ text }] }));
    setup([...cells, p('after')]);
    select(at('b0', 0), at('b0', 1));
    move(at('b1', 1));
    expect(texts()).toEqual(['b', 'cad', 'after']);
  });

  it('moves the end of a selection that empties cells into the rest of its last block', () => {
    const cells = ['ab', 'cd'].map((text, i) => ({ ...createCell('t', 'r', false), id: `b${i}`, content: [{ text }] }));
    setup([...cells, p('after')]);
    select(at('b1', 0), at('b1', 2));
    move(at('b2', 5));
    expect(texts()).toEqual(['ab', '', 'aftercd']);
    editor.undo();
    select(at('b0', 1), at('b2', 1));
    move(at('b2', 3));
    // The table stays, with the selected cells emptied; "after" keeps its rest.
    expect(texts().slice(0, 2)).toEqual(['a', '']);
    expect(texts().join('|')).toContain('ft');
    expect(texts().join('').split('').sort().join('')).toBe('aabcdefrt'.split('').sort().join(''));
  });
});

describe('moveSelection with copy', () => {
  const copy = (to: EditorPosition) => editor.chain().moveSelection(to, { copy: true }).run();

  it('leaves the text where it was and selects the copy, spaces included', () => {
    setup([p('one two'), p('left right')]);
    select(at('b0', 0), at('b0', 4));
    copy(at('b1', 5));
    expect(texts()).toEqual(['one two', 'left one right']);
    expect(selectedText()).toBe('one ');
  });

  it('leaves comments on the original only', () => {
    setup([{ content: [{ text: 'note', marks: [{ type: 'comment', attrs: { ids: ['c1'] } }, { type: 'bold' }] }] }, p('xy')]);
    select(at('b0', 0), at('b0', 4));
    copy(at('b1', 2));
    expect(editor.state.doc.blocks[0].content[0].marks!.map((m) => m.type)).toContain('comment');
    expect(editor.state.doc.blocks[1].content[1].marks).toEqual([{ type: 'bold' }]);
  });

  it('can go right after the text, but not inside it', () => {
    setup([p('ab')]);
    select(at('b0', 0), at('b0', 2));
    copy(at('b0', 1));
    expect(texts()).toEqual(['ab']);
    copy(at('b0', 2));
    expect(texts()).toEqual(['abab']);
  });
});
