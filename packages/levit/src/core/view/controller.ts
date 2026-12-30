import { LevitEditor } from '../editor.js';
import { caretAt, findBlockIndex, generateBlockId, getBlockText, isListItem, sliceDocument } from '../model/document.js';
import type { BlockNode } from '../model/types.js';
import { readClipboard, writeClipboard } from './clipboard.js';
import { tableAt } from '../model/table.js';
import { matchesShortcut } from '../plugin/plugin.js';
import { TABLE_SHORTCUTS, type TableShortcutCommand } from './table-shortcuts.js';
import { TEXT_ALIGN_SHORTCUTS, type TextAlign } from '../model/align.js';
import { BLOCK_MOVE_SHORTCUTS } from '../model/move.js';
import {
  domRangeToEditorSelection,
  domSelectionToEditorSelection,
  isImageElement,
  positionFromPoint,
  selectionTouches,
} from './selection.js';


type Chain = ReturnType<LevitEditor['chain']>;

/** beforeinput types that map straight to one editor command. */
const INPUT_COMMANDS: Record<string, (chain: Chain) => Chain> = {
  insertParagraph: (c) => c.splitBlock(),
  insertLineBreak: (c) => c.insertLineBreak(),
  deleteContentBackward: (c) => c.deleteBackward(),
  deleteContentForward: (c) => c.deleteForward(),
  deleteWordBackward: (c) => c.deleteWordBackward(),
  deleteWordForward: (c) => c.deleteWordForward(),
  deleteSoftLineBackward: (c) => c.deleteLineBackward(),
  deleteHardLineBackward: (c) => c.deleteLineBackward(),
  deleteSoftLineForward: (c) => c.deleteLineForward(),
  deleteHardLineForward: (c) => c.deleteLineForward(),
  deleteContent: (c) => c.deleteSelection(),
  deleteByCut: (c) => c.deleteSelection(),
  formatBold: (c) => c.toggleBold(),
  formatItalic: (c) => c.toggleItalic(),
  formatUnderline: (c) => c.toggleUnderline(),
  formatStrikeThrough: (c) => c.toggleStrike(),
  formatJustifyLeft: (c) => c.setTextAlign('left'),
  formatJustifyCenter: (c) => c.setTextAlign('center'),
  formatJustifyRight: (c) => c.setTextAlign('right'),
  formatJustifyFull: (c) => c.setTextAlign('justify'),
};

/** IME input. The browser edits the DOM; the result is applied on compositionend. */
const COMPOSITION_INPUT = new Set([
  'insertCompositionText',
  'deleteCompositionText',
  'insertFromComposition',
  'deleteByComposition',
]);

/** Drag data that tells a drag started in this editor from any other. */
const DRAG_TYPE = 'application/x-levit-drag';

/** True when the key that makes a drag copy instead of move is held (Option on a Mac, Ctrl elsewhere). */
const isCopyDrag = (e: DragEvent): boolean =>
  /Mac|iPhone|iPad/.test(navigator.platform) ? e.altKey : e.ctrlKey;

/**
 * Turns browser input into editor commands. Every edit is cancelled and
 * replayed on the document model, so the DOM never drifts away from it.
 */
export class InputController {
  private editor: LevitEditor;
  private container: HTMLElement;
  private isComposing = false;
  /** The last drag that started in this editor, and whether it drags the selected text. */
  private drag: { id: string; isSelection: boolean } | null = null;
  private listeners: [EventTarget, string, EventListener, boolean?][] = [];

  constructor(editor: LevitEditor, container: HTMLElement) {
    this.editor = editor;
    this.container = container;
    this.attach();
  }

  private on<E extends Event>(target: EventTarget, type: string, handler: (e: E) => void, capture?: boolean) {
    const listener = handler.bind(this) as EventListener;
    target.addEventListener(type, listener, capture);
    this.listeners.push([target, type, listener, capture]);
  }

  private attach(): void {
    this.on(this.container, 'beforeinput', this.handleBeforeInput);
    this.on(this.container, 'keydown', this.handleKeyDown);
    this.on(this.container, 'mousedown', this.handleMouseDown);
    this.on(this.container, 'click', this.handleClick);
    this.on(this.container, 'compositionstart', this.handleCompositionStart);
    this.on(this.container, 'compositionend', this.handleCompositionEnd);
    this.on(this.container, 'paste', this.handlePaste);
    this.on(this.container, 'copy', this.handleCopy);
    this.on(this.container, 'cut', this.handleCut);
    this.on(this.container, 'dragstart', this.handleDragStart);
    this.on(this.container, 'drop', this.handleDrop);
    this.on(document, 'selectionchange', this.handleSelectionChange);
  }

  destroy(): void {
    for (const [target, type, listener, capture] of this.listeners) {
      target.removeEventListener(type, listener, capture);
    }
    this.listeners = [];
  }

  get composing(): boolean {
    return this.isComposing;
  }

  private handleCompositionStart(): void {
    this.isComposing = true;
  }

  private handleCompositionEnd(e: CompositionEvent): void {
    this.isComposing = false;
    // When composition finishes, insert the composed text cleanly
    if (e.data) {
      this.editor.chain().insertText(e.data).run();
    } else {
      // Cancelled composition: throw away whatever the IME left in the DOM.
      this.editor.repairDOM();
    }
  }

  private handleBeforeInput(e: InputEvent): void {
    if (this.isComposing || COMPOSITION_INPUT.has(e.inputType)) return;
    // Nothing else may change the DOM behind the model's back.
    e.preventDefault();
    this.syncSelectionFromDOM();

    const type = e.inputType;
    const command = INPUT_COMMANDS[type];
    if (command) {
      command(this.editor.chain()).run();
      return;
    }

    switch (type) {
      case 'insertText': {
        const text = e.data || e.dataTransfer?.getData('text/plain');
        if (text) this.editor.chain().insertText(text).run();
        return;
      }
      case 'insertReplacementText': {
        // Autocorrect / spelling: replace the range the browser targets.
        const target = e.getTargetRanges?.()[0];
        const sel = target && domRangeToEditorSelection(this.container, target);
        if (sel) this.editor.setSelectionQuietly(sel);
        const text = e.data || e.dataTransfer?.getData('text/plain');
        if (text) this.editor.chain().insertPlainText(text).run();
        return;
      }
      case 'insertFromPaste':
      case 'insertFromPasteAsQuotation':
      case 'insertFromDrop':
      case 'insertFromYank':
        // Usually handled by the paste/drop events; this covers browsers that skip them.
        if (e.dataTransfer) this.insertData(e.dataTransfer);
        return;
      case 'historyUndo':
        this.editor.undo();
        return;
      case 'historyRedo':
        this.editor.redo();
        return;
      default:
        // Unsupported (lists via execCommand, colors, deleteByDrag...).
        return;
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.languageLabelKey(e)) return;
    if (this.isComposing) return;
    this.syncSelectionFromDOM();

    if (this.imageArrowKey(e)) return;

    const isMod = e.metaKey || e.ctrlKey;
    const hasModifier = isMod || e.altKey;

    // Plugin shortcuts come first; a handler returning false passes the key on.
    for (const { shortcut, run } of this.editor.schema.keymap) {
      if (!matchesShortcut(e, shortcut)) continue;
      if (run(this.editor) !== false) {
        e.preventDefault();
        return;
      }
    }

    if (isMod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) {
        this.editor.redo();
      } else {
        this.editor.undo();
      }
      return;
    }

    if (isMod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      this.editor.redo();
      return;
    }

    // Select all ourselves: Chrome selects nothing when the document starts
    // or ends with an image or divider.
    if (isMod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      this.editor.chain().selectAll().run();
      return;
    }

    if (isMod && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      this.editor.chain().toggleBold().run();
      return;
    }

    if (isMod && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      this.editor.chain().toggleItalic().run();
      return;
    }

    if (isMod && e.shiftKey && e.key.toLowerCase() === 'x') {
      e.preventDefault();
      this.editor.chain().toggleStrike().run();
      return;
    }

    if (isMod && e.shiftKey && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      this.editor.chain().toggleHighlight().run();
      return;
    }

    if (isMod && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      this.editor.chain().toggleUnderline().run();
      return;
    }

    // Mod+Shift+L, E, R, J align the line left, center, right or justify.
    const align = isMod && !e.defaultPrevented ? this.alignShortcut(e) : null;
    if (align) {
      e.preventDefault();
      this.editor.chain().setTextAlign(align).run();
      return;
    }

    // Mod+Shift+Up and Down move the selected blocks. At the top or bottom
    // the keys do what the browser does (select to the start or end).
    const direction = isMod && !e.defaultPrevented ? this.moveShortcut(e) : null;
    if (direction) {
      const tr = this.editor.state.tr.moveBlocks(direction);
      if (tr.docChanged) {
        e.preventDefault();
        this.editor.dispatch(tr);
        return;
      }
    }

    // Table shortcuts, with the caret in one cell: Mod+Enter adds a row below
    // and Mod+Alt+Enter a column right; Mod+Shift+Backspace deletes the row
    // and Mod+Alt+Backspace the column.
    const tableCommand = isMod && !e.defaultPrevented ? this.tableShortcut(e) : null;
    if (tableCommand) {
      e.preventDefault();
      tableCommand();
      return;
    }

    // Tab moves between table cells (adding a row after the last one).
    // Shift+Tab in the first cell is left to the browser, so keyboard users
    // can still leave the editor.
    if (e.key === 'Tab' && !isMod && !e.altKey && !e.defaultPrevented && this.editor.isInTable()) {
      const { doc, selection } = this.editor.state;
      if (e.shiftKey && tableAt(doc, selection.head.blockId)?.start === findBlockIndex(doc, selection.head.blockId)) return;
      e.preventDefault();
      if (e.shiftKey) this.editor.chain().goToPreviousCell().run();
      else this.editor.chain().goToNextCell().run();
      return;
    }

    // Tab nests list items. Elsewhere it keeps moving focus, so keyboard
    // users can still leave the editor.
    if (e.key === 'Tab' && !isMod && !e.altKey && !e.defaultPrevented && this.inListItem()) {
      e.preventDefault();
      if (e.shiftKey) this.editor.chain().outdentListItem().run();
      else this.editor.chain().indentListItem().run();
      return;
    }

    if (e.key === 'Enter' && isMod && !e.defaultPrevented) {
      e.preventDefault();
      this.editor.chain().toggleTaskChecked().toggleBlockOpen().run();
      return;
    }

    if (e.key === 'Enter' && !e.defaultPrevented) {
      e.preventDefault();
      // Browsers disagree on what Shift+Enter means (WebKit sends insertParagraph).
      if (e.shiftKey) this.editor.chain().insertLineBreak().run();
      else this.editor.chain().splitBlock().run();
      return;
    }

    // With a modifier, Backspace/Delete delete a word or line. The browser
    // reports which one through beforeinput, so leave those to it.
    if (e.key === 'Backspace' && !hasModifier && !e.defaultPrevented) {
      e.preventDefault();
      this.editor.chain().deleteBackward().run();
      return;
    }

    if (e.key === 'Delete' && !hasModifier && !e.defaultPrevented) {
      e.preventDefault();
      this.editor.chain().deleteForward().run();
      return;
    }
  }

  /**
   * A click on a task checkbox toggles it. Pressing a code block's language
   * label does not move the caret either; the click on it asks (handleClick).
   */
  private handleMouseDown(e: MouseEvent): void {
    // Pressing the language label must not move the caret; the click asks.
    if (this.languageLabel(e.target)) {
      e.preventDefault();
      return;
    }

    // Pressing an image selects it.
    const figure = (e.target as Element | null)?.closest?.('[data-block-id]');
    if (figure?.parentNode === this.container && isImageElement(figure) && this.editor.isEditable) {
      e.preventDefault();
      const blockId = figure.getAttribute('data-block-id')!;
      this.container.focus({ preventScroll: true });
      this.editor.dispatch(this.editor.state.tr.setSelection(caretAt(blockId, 0)));
      return;
    }

    this.pressBox(e);
  }

  /** A press on a task checkbox or a toggle's button checks it or opens it. */
  private pressBox(e: MouseEvent): void {
    const box = (e.target as Element | null)?.closest?.('.levit-task-checkbox, .levit-toggle-button');
    if (!box || !this.container.contains(box)) return;
    e.preventDefault();
    const blockId = box.closest('[data-block-id]')?.getAttribute('data-block-id');
    if (!blockId || !this.editor.isEditable) return;
    if (box.classList.contains('levit-toggle-button')) this.editor.chain().toggleBlockOpen(blockId).run();
    else this.editor.chain().toggleTaskChecked(blockId).run();
  }

  /**
   * A click on a code block's language label. A click with no press before
   * it (detail 0, as a screen reader sends) also works a checkbox or toggle.
   */
  private handleClick(e: MouseEvent): void {
    if (e.detail === 0) this.pressBox(e);
    const label = this.languageLabel(e.target);
    if (!label || !this.editor.isEditable) return;
    e.preventDefault();
    this.askLanguage(label);
  }

  private languageLabel(target: EventTarget | null): HTMLElement | null {
    const label = (target as Element | null)?.closest?.<HTMLElement>('.levit-code-language');
    return label && this.container.contains(label) ? label : null;
  }

  private askLanguage(label: HTMLElement): void {
    // The prompt takes the focus; it comes back only if the editor had it.
    const hadFocus = this.editor.hasFocus();
    const pre = label.closest('[data-block-id]');
    const blockId = pre?.getAttribute('data-block-id');
    const language = window.prompt(this.editor.messages.codeLanguagePrompt, pre?.getAttribute('data-language') ?? '');
    if (blockId && language !== null) this.editor.chain().setCodeLanguage(language, blockId).run();
    if (hadFocus) this.editor.focus();
  }

  /** The alignment for an alignment shortcut, when the selection has a line that can be aligned, or null. */
  private alignShortcut(e: KeyboardEvent): TextAlign | null {
    if (!this.editor.isEditable || !this.editor.canSetTextAlign()) return null;
    const entries = Object.entries(TEXT_ALIGN_SHORTCUTS) as [TextAlign, string][];
    return entries.find(([, shortcut]) => matchesShortcut(e, shortcut))?.[0] ?? null;
  }

  /** The direction for a block move shortcut in an editable editor, or null. */
  private moveShortcut(e: KeyboardEvent): 'up' | 'down' | null {
    if (!this.editor.isEditable) return null;
    if (matchesShortcut(e, BLOCK_MOVE_SHORTCUTS.up)) return 'up';
    return matchesShortcut(e, BLOCK_MOVE_SHORTCUTS.down) ? 'down' : null;
  }

  /**
   * The command for a table shortcut (TABLE_SHORTCUTS) with the caret in one
   * cell of an editable editor, or null. A held delete key deletes only once:
   * its repeats do nothing.
   */
  private tableShortcut(e: KeyboardEvent): (() => void) | null {
    const { selection } = this.editor.state;
    if (!this.editor.isEditable || selection.anchor.blockId !== selection.head.blockId || !this.editor.isInTable()) return null;
    for (const [command, shortcut] of Object.entries(TABLE_SHORTCUTS) as [TableShortcutCommand, string][]) {
      if (!matchesShortcut(e, shortcut)) continue;
      if (e.repeat && command.startsWith('delete')) return () => {};
      return () => this.editor.chain()[command]().run();
    }
    return null;
  }

  /**
   * Keys for the language label: Alt+F10 in a code block moves focus to it,
   * and on the label Enter or Space asks for a language and Escape goes back
   * to the text. True when the key was one of these.
   */
  private languageLabelKey(e: KeyboardEvent): boolean {
    const label = this.languageLabel(e.target);
    if (label) {
      // Locked (an AI answer streaming in): Escape must reach the AI to stop it.
      if (!this.editor.isEditable) return true;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.askLanguage(label);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.editor.focus();
      } else if (e.metaKey || e.ctrlKey) {
        // Shortcuts (undo, plugin keys) work as in the text.
        return false;
      }
      // Other keys on the label do not edit the code.
      return true;
    }
    if (e.key !== 'F10' || !e.altKey) return false;
    // The caret may have moved without a selectionchange yet.
    this.syncSelectionFromDOM();
    const { doc, selection } = this.editor.state;
    if (!selection.isCollapsed) return false;
    const pre = this.container.querySelector(`[data-block-id="${CSS.escape(selection.head.blockId)}"]`);
    const block = doc.blocks[findBlockIndex(doc, selection.head.blockId)];
    const target = block?.type === 'code_block' ? pre?.querySelector<HTMLElement>('.levit-code-language') : null;
    if (!target) return false;
    e.preventDefault();
    target.focus();
    return true;
  }

  private inListItem(): boolean {
    const { doc, selection } = this.editor.state;
    const block = doc.blocks[findBlockIndex(doc, selection.anchor.blockId)];
    return !!block && isListItem(block.type);
  }

  private handlePaste(e: ClipboardEvent): void {
    if (this.isComposing) return;
    e.preventDefault();
    this.syncSelectionFromDOM();
    if (e.clipboardData) this.insertData(e.clipboardData);
  }

  private handleCopy(e: ClipboardEvent): void {
    this.writeSelection(e);
  }

  private handleCut(e: ClipboardEvent): void {
    if (!this.writeSelection(e)) return;
    // A selected image is a caret on it: deleting forward removes it.
    if (this.editor.getSelectedImage()) this.editor.chain().deleteForward().run();
    else this.editor.chain().deleteSelection().run();
  }

  /** Puts the selection (or the selected image) on the clipboard in Levit's own HTML. */
  private writeSelection(e: ClipboardEvent): boolean {
    this.syncSelectionFromDOM();
    const { doc, selection } = this.editor.state;
    const image = this.editor.getSelectedImage() ? doc.blocks[findBlockIndex(doc, selection.head.blockId)] : null;
    const blocks = image ? [image] : sliceDocument(doc, selection);
    if (blocks.length === 0 || !e.clipboardData) return false;
    e.preventDefault();
    writeClipboard(e.clipboardData, blocks, this.editor.schema.plugins);
    return true;
  }

  private handleDragStart(e: DragEvent): void {
    this.drag = null;
    if (!e.dataTransfer) return;
    this.syncSelectionFromDOM();
    const isSelection = !this.editor.state.selection.isCollapsed && selectionTouches(e.target as Node);
    this.drag = { id: generateBlockId('drag'), isSelection };
    // Recognized by its data at the drop: dragend does not come when the
    // dragged text was redrawn meanwhile.
    e.dataTransfer.setData(DRAG_TYPE, this.drag.id);
    if (!isSelection) return;
    const { doc, selection } = this.editor.state;
    writeClipboard(e.dataTransfer, sliceDocument(doc, selection), this.editor.schema.plugins);
  }

  private handleDrop(e: DragEvent): void {
    // The browser would move or insert DOM nodes itself, so always cancel.
    e.preventDefault();
    const data = e.dataTransfer;
    if (!data || !this.editor.isEditable) return;
    const drag = this.drag && data.getData(DRAG_TYPE) === this.drag.id ? this.drag : null;
    this.drag = null;
    if (drag) {
      // Only selected text can be moved, not a link dragged by itself.
      const to = drag.isSelection ? positionFromPoint(this.container, e.clientX, e.clientY) : null;
      if (to) this.editor.chain().moveSelection(to, { copy: isCopyDrag(e) }).run();
      return;
    }
    if (data.types.includes('Files') && !this.editor.canUploadImages) return;

    const pos = positionFromPoint(this.container, e.clientX, e.clientY);
    if (pos) this.editor.setSelectionQuietly({ anchor: pos, head: pos, isCollapsed: true });
    else this.syncSelectionFromDOM();
    this.insertData(data);
  }

  /** Inserts pasted or dropped data at the selection as one undo step. */
  private insertData(data: DataTransfer): void {
    // Image files (screenshots, files from the desktop) go to the uploader.
    const images = Array.from(data.files ?? []).filter((f) => f.type.startsWith('image/'));
    if (images.length > 0 && this.editor.canUploadImages) {
      void this.editor.uploadImages(images);
      return;
    }

    const { doc, selection } = this.editor.state;
    const block = doc.blocks[findBlockIndex(doc, selection.anchor.blockId)];
    const content = readClipboard(data, block?.type === 'code_block', this.editor.schema.plugins);
    if (!content) return;
    if ('text' in content) this.editor.chain().insertPlainText(content.text).run();
    else this.editor.chain().insertFragment(content.blocks).run();
  }

  /**
   * The arrow keys stop on images: Left at the start of the block after one,
   * or Right at the end of the block before one, selects it. From a selected
   * image, Left and Up go to the end of the block before it, Right and Down to
   * the start of the block after it (or the next image). Dividers are stepped
   * over. Returns true when it handled the key.
   */
  private imageArrowKey(e: KeyboardEvent): boolean {
    const dir = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    // A menu that took the key (the slash menu's size grid) keeps it.
    if (!dir || e.defaultPrevented || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return false;
    const { doc, selection } = this.editor.state;
    if (!selection.isCollapsed) return false;
    const index = findBlockIndex(doc, selection.head.blockId);
    const block = doc.blocks[index];
    if (!block) return false;
    const isImage = (b: BlockNode | undefined) => b?.type === 'image';
    const atomic = (b: BlockNode) => this.editor.schema.isAtom(b.type);

    if (isImage(block)) {
      // The nearest block that is not a divider, in the key's direction, or
      // the divider next to it when only dividers are left (typing on one
      // writes in a new line after it).
      let i = index + dir;
      while (doc.blocks[i] && atomic(doc.blocks[i]) && !isImage(doc.blocks[i])) i += dir;
      const next = doc.blocks[i] ?? doc.blocks[index + dir];
      e.preventDefault();
      if (!next) return true;
      const offset = dir < 0 && !atomic(next) ? getBlockText(next).length : 0;
      this.editor.dispatch(this.editor.state.tr.setSelection(caretAt(next.id, offset)));
      return true;
    }

    // Only Left and Right step onto an image; Up and Down move by lines.
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return false;
    const atEdge = dir < 0 ? selection.head.offset === 0 : selection.head.offset === getBlockText(block).length;
    const next = doc.blocks[index + dir];
    if (!atEdge || !isImage(next) || atomic(block)) return false;
    e.preventDefault();
    this.editor.dispatch(this.editor.state.tr.setSelection(caretAt(next.id, 0)));
    return true;
  }

  private handleSelectionChange(): void {
    if (this.isComposing) return;
    this.syncSelectionFromDOM();
  }

  // selectionchange fires asynchronously, so a key pressed right after the caret
  // moves can arrive before it. Read the DOM selection before every edit instead.
  private syncSelectionFromDOM(): void {
    const newSel = domSelectionToEditorSelection(this.container);
    if (newSel) {
      this.editor.setSelectionQuietly(newSel);
    }
  }
}
