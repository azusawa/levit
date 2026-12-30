import { BlockNode, DocumentData, EditorPosition, EditorSelection, InlineMark } from './model/types.js';
import { alignableIndexes, selectionTextAlign, type TextAlign } from './model/align.js';
import { EditorState } from './state/state.js';
import { HistoryManager } from './state/history.js';
import { Transaction, type ImageChanges } from './state/transaction.js';
import { normalizeImageAlign, normalizeImageSize, type ImageAlign, type ImageSize } from './model/image.js';
import { DOMReconciler } from './view/reconciler.js';
import { isImageElement, restoreDOMSelection } from './view/selection.js';
import { InputController } from './view/controller.js';
import { DOMGuard } from './view/dom-guard.js';
import { documentFromJSON, documentToJSON } from '../serializers/json.js';
import { findBlockIndex, getBlockText, sliceBlockContent, sliceDocument } from './model/document.js';
import { COLORS, normalizeColor, type ColorKind } from './model/colors.js';
import { tableAt } from './model/table.js';
import { applyInputRules, defaultInputRules } from './plugin/input-rules.js';
import { Schema, type LevitPlugin } from './plugin/plugin.js';
import { en, format, type LevitMessages } from '../i18n/messages.js';
import { documentToHTML } from '../serializers/html.js';
import { documentToMarkdown } from '../serializers/markdown.js';
import { EventEmitter, type EditorEventHandler, type EditorEventName } from './events.js';

export interface EditorOptions {
  element: HTMLElement;
  initialContent?: DocumentData | any;
  placeholder?: string;
  onChange?: (editor: LevitEditor) => void;
  onSelectionChange?: (selection: EditorSelection) => void;
  /**
   * Uploads an image file and returns its URL. When set, pasted and dropped
   * image files are uploaded and inserted; without it they are ignored.
   */
  uploadImage?: (file: File) => Promise<string>;
  /** Called when something fails in the background, such as an image upload. */
  onError?: (error: unknown) => void;
  /**
   * Highlights code blocks that have a language. Returns HTML for the code,
   * for example from highlight.js or Shiki. Only <span> elements with class
   * and style are kept, and the text must stay the same.
   */
  highlightCode?: (code: string, language: string) => string;
  /** Plugins that add blocks, marks, commands, keys and shortcuts. */
  plugins?: LevitPlugin[];
  /** Text for menus, prompts and screen readers. English by default; pass `ko` or your own. */
  messages?: Partial<LevitMessages>;
  /**
   * The colors the palettes offer, in order: built-in names like 'red', or
   * your own as { name, label }, drawn with --levit-color-<name> and
   * --levit-bg-<name> that your CSS sets. Default: the nine built-in colors.
   */
  colors?: (string | { name: string; label: string })[];
  /** Offer a color picker for any other color after the palette. Default: true. */
  colorPicker?: boolean;
}

/** The colors option as a list of distinct color names, with their labels. */
function paletteFrom(colors: EditorOptions['colors']): { name: string; label?: string }[] {
  if (!colors) return COLORS.map((c) => ({ name: c.name }));
  const out: { name: string; label?: string }[] = [];
  for (const entry of colors) {
    const name = typeof entry === 'string' ? entry : entry?.name;
    const color = normalizeColor(name);
    // Names only: a hex color has no theme variables.
    if (!color || color !== name || color.startsWith('#') || out.some((c) => c.name === color)) continue;
    out.push(typeof entry === 'string' ? { name: color } : { name: color, label: String(entry.label) });
  }
  return out;
}

export class ChainedCommands {
  private editor: LevitEditor;
  private tr: Transaction;

  constructor(editor: LevitEditor) {
    this.editor = editor;
    this.tr = editor.state.tr;
  }

  insertText(text: string): this {
    this.tr.insertText(text);
    applyInputRules(this.tr, [...this.editor.schema.inputRules, ...defaultInputRules]);
    return this;
  }

  /** Runs a plugin command by name as part of this chain. */
  exec(name: string, ...args: any[]): this {
    const command = this.editor.schema.commands.get(name);
    if (!command) throw new Error(`Unknown command "${name}"`);
    command(...args)(this.tr, this.editor);
    return this;
  }

  /** Inserts text as it is, without Markdown shortcuts (used for pasting). */
  insertPlainText(text: string): this {
    this.tr.insertText(text);
    return this;
  }

  insertLineBreak(): this {
    this.tr.insertLineBreak();
    return this;
  }

  insertFragment(blocks: BlockNode[]): this {
    this.tr.insertFragment(blocks);
    return this;
  }

  deleteSelection(): this {
    this.tr.deleteRange();
    return this;
  }

  deleteBackward(): this {
    this.tr.deleteBackward();
    return this;
  }

  deleteForward(): this {
    this.tr.deleteForward();
    return this;
  }

  deleteWordBackward(): this {
    this.tr.deleteWordBackward();
    return this;
  }

  deleteWordForward(): this {
    this.tr.deleteWordForward();
    return this;
  }

  deleteLineBackward(): this {
    this.tr.deleteLineBackward();
    return this;
  }

  deleteLineForward(): this {
    this.tr.deleteLineForward();
    return this;
  }

  splitBlock(type?: string, attrs?: Record<string, any>): this {
    this.tr.splitBlock(type, attrs);
    return this;
  }

  setBlockType(type: string, attrs: Record<string, any> = {}): this {
    this.tr.setBlockType(type, attrs);
    return this;
  }

  /** Opens or closes a toggle (the one at the caret by default). */
  toggleBlockOpen(blockId?: string): this {
    this.tr.toggleBlockOpen(blockId);
    return this;
  }

  /** Checks or unchecks a task item (the one at the caret by default). */
  toggleTaskChecked(blockId?: string): this {
    this.tr.toggleTaskChecked(blockId);
    return this;
  }

  /** Nests the selected list items one level deeper. */
  indentListItem(): this {
    this.tr.indentListItem();
    return this;
  }

  /** Moves the selected list items one level up. */
  outdentListItem(): this {
    this.tr.outdentListItem();
    return this;
  }

  /** Turns the selected blocks into code, optionally with a language. */
  setCodeBlock(language?: string): this {
    this.tr.setBlockType('code_block', {});
    if (language) this.tr.setCodeLanguage(language);
    return this;
  }

  /** Sets the language of the selected code block, or of the one with blockId. */
  setCodeLanguage(language: string, blockId?: string): this {
    this.tr.setCodeLanguage(language, blockId);
    return this;
  }

  selectAll(): this {
    this.tr.selectAll();
    return this;
  }

  /** Inserts a divider (horizontal rule) at the caret. */
  insertHorizontalRule(): this {
    this.tr.insertHorizontalRule();
    return this;
  }

  /** Inserts an image at the caret. Unsafe URLs are ignored. */
  insertImage(image: { src: string; alt?: string }): this {
    this.tr.insertImage(image);
    return this;
  }

  /**
   * Changes the selected image: size ('small', 'medium', 'full' or null for
   * its own size), alignment ('left', 'center', 'right') and alt text.
   */
  updateImage(changes: ImageChanges): this {
    this.tr.updateImage(changes);
    return this;
  }

  /** Inserts an empty table at the caret (3 by 3 with a header row by default). */
  insertTable(rows = 3, cols = 3, options: { header?: boolean } = {}): this {
    this.tr.insertTable(rows, cols, options);
    return this;
  }

  /** Turns the selected lines into a table, split at tabs or commas. */
  convertToTable(): this {
    this.tr.convertToTable();
    return this;
  }

  /** Adds a row above the caret's row. */
  addRowBefore(): this {
    this.tr.addRow('before');
    return this;
  }

  /** Adds a row below the caret's row. */
  addRowAfter(): this {
    this.tr.addRow('after');
    return this;
  }

  /** Adds a column left of the caret's column. */
  addColumnBefore(): this {
    this.tr.addColumn('before');
    return this;
  }

  /** Adds a column right of the caret's column. */
  addColumnAfter(): this {
    this.tr.addColumn('after');
    return this;
  }

  deleteRow(): this {
    this.tr.deleteRow();
    return this;
  }

  deleteColumn(): this {
    this.tr.deleteColumn();
    return this;
  }

  deleteTable(): this {
    this.tr.deleteTable();
    return this;
  }

  /** Turns the first row of the table into a header row, or back. */
  toggleHeaderRow(): this {
    this.tr.toggleHeaderRow();
    return this;
  }

  /** Moves to the next cell, adding a row after the last one. */
  goToNextCell(): this {
    this.tr.goToNextCell();
    return this;
  }

  goToPreviousCell(): this {
    this.tr.goToPreviousCell();
    return this;
  }

  setLink(href: string): this {
    this.tr.setLink(href);
    return this;
  }

  unsetLink(): this {
    this.tr.setLink(null);
    return this;
  }

  toggleMark(mark: InlineMark): this {
    this.tr.toggleMark(mark);
    return this;
  }

  toggleBold(): this {
    return this.toggleMark({ type: 'bold' });
  }

  toggleItalic(): this {
    return this.toggleMark({ type: 'italic' });
  }

  toggleUnderline(): this {
    return this.toggleMark({ type: 'underline' });
  }

  toggleStrike(): this {
    return this.toggleMark({ type: 'strike' });
  }

  toggleHighlight(): this {
    return this.toggleMark({ type: 'highlight' });
  }

  /**
   * Colors the selected text: a color name such as "red", drawn with the
   * theme's --levit-color-red, or a hex color like "#e03131". null removes
   * the color. A value that is neither is ignored.
   */
  setColor(color: string | null): this {
    if (color === null) return this.unsetColor();
    const value = normalizeColor(color);
    if (value) this.tr.setMark('color', { color: value });
    return this;
  }

  unsetColor(): this {
    this.tr.setMark('color', null);
    return this;
  }

  /** Highlights the selected text in a color (see setColor); yellow without one. */
  setHighlight(color?: string): this {
    if (color === undefined) {
      this.tr.setMark('highlight', {});
      return this;
    }
    const value = normalizeColor(color);
    if (value) this.tr.setMark('highlight', { color: value });
    return this;
  }

  unsetHighlight(): this {
    this.tr.setMark('highlight', null);
    return this;
  }

  /** Colors the selected table cells (see setColor); null takes the color off. */
  setCellBackground(color: string | null): this {
    this.tr.setCellBackground(color);
    return this;
  }

  /** Colors the lines of the caret's table (see setColor); null takes the color off. */
  setTableBorder(color: string | null): this {
    this.tr.setTableBorder(color);
    return this;
  }

  setHeading(level = 1): this {
    this.tr.setBlockType('heading', { level });
    return this;
  }

  /** Aligns the selected paragraphs, headings and quotes; 'left' takes the alignment off. */
  setTextAlign(align: TextAlign): this {
    this.tr.setTextAlign(align);
    return this;
  }

  setParagraph(): this {
    this.tr.setBlockType('paragraph', {});
    return this;
  }

  /** Moves the selected blocks one place up (a table moves whole, a list item with its nested items). */
  moveBlocksUp(): this {
    this.tr.moveBlocks('up');
    return this;
  }

  /** Moves the selected blocks one place down. */
  moveBlocksDown(): this {
    this.tr.moveBlocks('down');
    return this;
  }

  /** Moves a block (with its table or nested items) to a place: an index between blocks, 0 before the first. */
  moveBlock(blockId: string, place: number): this {
    this.tr.moveBlock(blockId, place);
    return this;
  }

  /** Moves the selected text (or, with copy, a copy of it) to a place outside it and selects it there, as dragging does. */
  moveSelection(to: EditorPosition, options: { copy?: boolean } = {}): this {
    this.tr.moveSelection(to, options);
    return this;
  }

  /** Puts a copy of the block (the selected blocks without an id) below it, with the caret in the copy. */
  duplicateBlock(blockId?: string): this {
    this.tr.duplicateBlock(blockId);
    return this;
  }

  /** Deletes the block (the selected blocks without an id), a table whole, a list item with its nested items. */
  deleteBlock(blockId?: string): this {
    this.tr.deleteBlock(blockId);
    return this;
  }

  run(): boolean {
    this.editor.dispatch(this.tr);
    return true;
  }
}

/** Another undo history for the editor (see setHistory). */
export interface EditorHistory {
  /** Returns false when there was nothing to undo. */
  undo(): boolean;
  redo(): boolean;
}

export class LevitEditor {
  public state: EditorState;
  public readonly container: HTMLElement;
  /** Block and mark types, commands and keys added by plugins. */
  public readonly schema: Schema;
  /** Plugin commands, run at once: editor.commands.name(...args). */
  public readonly commands: Record<string, (...args: any[]) => boolean>;
  /** The messages in use: the defaults with the messages option on top. */
  public readonly messages: LevitMessages;
  /** The colors the palettes offer (the colors option). A color without a label uses the messages. */
  public readonly colors: readonly { name: string; label?: string }[];
  /** Whether the palettes offer a color picker (the colorPicker option). */
  public readonly colorPicker: boolean;
  private cleanups: (() => void)[] = [];
  private originalAttributes = new Map<string, string | null>();
  private addedRootClass = false;
  private reconciler: DOMReconciler;
  private controller: InputController;
  private guard: DOMGuard;
  private options: EditorOptions;
  private events: EventEmitter;
  private domListeners: [string, EventListener][] = [];

  constructor(options: EditorOptions) {
    this.options = options;
    this.container = options.element;
    this.events = new EventEmitter((error) => this.reportError(error));
    this.schema = new Schema(options.plugins ?? []);
    this.messages = { ...en, ...options.messages };
    this.colors = paletteFrom(options.colors);
    this.colorPicker = options.colorPicker !== false;
    this.commands = {};
    for (const [name, command] of this.schema.commands) {
      this.commands[name] = (...args) => {
        const tr = this.state.tr;
        if (command(...args)(tr, this) === false) return false;
        this.dispatch(tr);
        return true;
      };
    }

    // Remember the attributes the editor is about to set, so destroy() can
    // give the element back as it was.
    const owned = ['contenteditable', 'spellcheck', 'data-placeholder', 'aria-placeholder', 'role', 'aria-multiline', 'aria-label', 'aria-readonly', 'aria-busy'];
    for (const name of owned) this.originalAttributes.set(name, this.container.getAttribute(name));
    this.addedRootClass = !this.container.classList.contains('levit-editor-root');

    // Configure container
    this.container.classList.add('levit-editor-root');
    this.container.contentEditable = 'true';
    this.container.spellcheck = false;

    if (options.placeholder) {
      this.container.setAttribute('data-placeholder', options.placeholder);
      this.container.setAttribute('aria-placeholder', options.placeholder);
    }

    // Initialize document
    const initialDoc = options.initialContent
      ? documentFromJSON(options.initialContent)
      : undefined;

    // Screen readers announce the editor as a multi-line text field.
    this.container.setAttribute('role', 'textbox');
    this.container.setAttribute('aria-multiline', 'true');
    if (!this.container.hasAttribute('aria-label') && !this.container.hasAttribute('aria-labelledby')) {
      this.container.setAttribute('aria-label', this.messages.editorLabel);
    }

    this.state = EditorState.create({ doc: initialDoc, schema: this.schema });
    this.reconciler = new DOMReconciler(this.container, {
      highlightCode: options.highlightCode,
      schema: this.schema,
      messages: this.messages,
    });
    this.controller = new InputController(this, this.container);

    // Initial render
    this.reconciler.render(this.state);
    this.guard = new DOMGuard(this.container, () => this.controller.composing, () => this.repairDOM());

    for (const name of ['focus', 'blur'] as const) {
      const listener = (event: Event) => {
        // Focus moving to or from a control inside the editor (the code
        // language label) is not the editor gaining or losing focus.
        const other = (event as FocusEvent).relatedTarget as Node | null;
        if (other && this.container.contains(other)) return;
        this.events.emit(name, { editor: this, event: event as FocusEvent });
      };
      this.container.addEventListener(name, listener);
      this.domListeners.push([name, listener]);
    }

    try {
      for (const plugin of this.schema.plugins) {
        const cleanup = plugin.setup?.(this);
        if (typeof cleanup === 'function') this.cleanups.push(cleanup);
      }
    } catch (error) {
      // No editor is returned, so nobody could call destroy(): undo the
      // setup done so far and give the element back as it was.
      this.destroy();
      throw error;
    }
  }

  /** A message with its `{placeholders}` filled in. */
  t(key: keyof LevitMessages, values?: Record<string, string>): string {
    return format(this.messages[key], values);
  }

  /** Listens to an editor event. Returns a function that stops listening. */
  on<K extends EditorEventName>(name: K, handler: EditorEventHandler<K>): () => void {
    return this.events.on(name, handler);
  }

  off<K extends EditorEventName>(name: K, handler: EditorEventHandler<K>): void {
    this.events.off(name, handler);
  }

  /** Sends an error to onError, or to the console when there is none. */
  reportError(error: unknown): void {
    if (this.options.onError) this.options.onError(error);
    else console.error(error);
  }

  /** Tells listeners that the document changed. */
  private notifyUpdate(transaction?: Transaction): void {
    this.events.emit('update', { editor: this, transaction });
    this.options.onChange?.(this);
  }

  private notifySelection(): void {
    this.markSelectedImage();
    this.events.emit('selectionUpdate', { editor: this, selection: this.state.selection });
    this.options.onSelectionChange?.(this.state.selection);
  }

  /** Renders the model and tells the guard that these DOM changes are ours. */
  private render(): void {
    this.reconciler.render(this.state);
    this.markSelectedImage();
    this.guard?.ignorePending();
  }

  /** What markSelectedImage last looked at, and the image it marked. */
  private markedImage: { id: string | null; doc: DocumentData; el: HTMLElement | null } | null = null;

  /**
   * Marks the selected image (data-selected) for theme.css, and the editor
   * while one is (levit-image-selected), which hides the caret.
   */
  private markSelectedImage(): void {
    const { selection, doc } = this.state;
    const id = selection.isCollapsed ? selection.head.blockId : null;
    // Render and the selection notice both ask after one change: once is enough.
    const last = this.markedImage;
    if (last && last.id === id && last.doc === doc && (!last.el || last.el.isConnected)) return;
    const el = id ? this.container.querySelector<HTMLElement>(`:scope > [data-block-id="${CSS.escape(id)}"]`) : null;
    const selected = el && isImageElement(el) ? el : null;
    if (last?.el && last.el !== selected) last.el.removeAttribute('data-selected');
    selected?.setAttribute('data-selected', '');
    this.container.classList.toggle('levit-image-selected', !!selected);
    this.markedImage = { id, doc, el: selected };
  }

  chain(): ChainedCommands {
    return new ChainedCommands(this);
  }

  dispatch(tr: Transaction): void {
    // With another history (setHistory), the built-in one records nothing.
    if (this.history) tr.setMeta('addToHistory', false);
    this.state = this.state.apply(tr);

    if (tr.docChanged) {
      this.render();
    }
    // A change from elsewhere (meta remote) must not take the page selection
    // or focus from where the user is, like a comment box.
    const remote = tr.getMeta('remote') === true;
    if ((tr.selectionChanged || tr.docChanged) && (!remote || this.hasFocus())) {
      restoreDOMSelection(this.container, this.state.selection);
    }

    this.events.emit('transaction', { editor: this, transaction: tr });
    if (tr.docChanged) this.notifyUpdate(tr);
    if (tr.selectionChanged || tr.docChanged) this.notifySelection();
  }

  /** True when an uploadImage option was given. */
  get canUploadImages(): boolean {
    return typeof this.options.uploadImage === 'function';
  }

  /**
   * Uploads image files one by one with the uploadImage option and inserts
   * each at the caret as it finishes. Failures go to onError.
   */
  async uploadImages(files: File[]): Promise<void> {
    const upload = this.options.uploadImage;
    if (!upload) return;
    for (const file of files.filter((f) => f.type.startsWith('image/'))) {
      try {
        const src = await upload(file);
        this.chain().insertImage({ src, alt: file.name }).run();
      } catch (error) {
        this.reportError(error);
      }
    }
  }

  /** False while editing is locked, for example while an AI answer streams in. */
  get isEditable(): boolean {
    return this.container.getAttribute('contenteditable') === 'true';
  }

  /** Locks or unlocks editing. Commands still work; only typing is blocked. */
  setEditable(editable: boolean): void {
    this.container.contentEditable = editable ? 'true' : 'false';
    if (editable) this.container.removeAttribute('aria-readonly');
    else this.container.setAttribute('aria-readonly', 'true');
  }

  /**
   * Replaces the whole editor state, for example with one built from an
   * earlier state so a series of changes is undone in one step.
   */
  replaceState(state: EditorState, transaction?: Transaction): void {
    // With another history, the built-in one records nothing (see dispatch).
    if (this.history) state = this.withoutHistory(state);
    const docChanged = state.doc !== this.state.doc;
    this.state = state;
    if (docChanged) this.render();
    restoreDOMSelection(this.container, this.state.selection);
    if (transaction) this.events.emit('transaction', { editor: this, transaction });
    if (docChanged) this.notifyUpdate(transaction);
    this.notifySelection();
  }

  /** Rebuilds the DOM from the document model, undoing any outside change. */
  repairDOM(): void {
    this.reconciler.invalidate();
    this.render();
    restoreDOMSelection(this.container, this.state.selection);
  }

  setSelectionQuietly(selection: EditorSelection): void {
    if (sameSelection(selection, this.state.selection)) return;
    this.state = this.state.setSelection(selection);
    this.notifySelection();
  }

  /** True when the editor (or something in it) has the keyboard focus. */
  hasFocus(): boolean {
    const active = this.container.ownerDocument.activeElement;
    return !!active && this.container.contains(active);
  }

  /** True while an IME is composing text (Korean, Japanese, Chinese input). */
  get isComposing(): boolean {
    return this.controller.composing;
  }

  private history: EditorHistory | null = null;

  /**
   * Sends undo and redo (also the keys) to another history, like the shared
   * one of a collaboration binding that undoes only this user's changes. The
   * built-in history then records nothing. null goes back to it.
   */
  setHistory(history: EditorHistory | null): void {
    this.history = history;
    // What the built-in history holds would undo across the other one.
    this.state = this.withoutHistory(this.state);
  }

  /** The state with an empty built-in history. */
  private withoutHistory(state: EditorState): EditorState {
    if (!state.history.canUndo() && !state.history.canRedo()) return state;
    return new EditorState(state.doc, state.selection, new HistoryManager(), state.storedMarks, state.schema);
  }

  undo(): boolean {
    if (this.history) return this.history.undo();
    if (!this.state.history.canUndo()) return false;
    this.state = this.state.undo();
    this.render();
    restoreDOMSelection(this.container, this.state.selection);
    this.notifyUpdate();
    this.notifySelection();
    return true;
  }

  redo(): boolean {
    if (this.history) return this.history.redo();
    if (!this.state.history.canRedo()) return false;
    this.state = this.state.redo();
    this.render();
    restoreDOMSelection(this.container, this.state.selection);
    this.notifyUpdate();
    this.notifySelection();
    return true;
  }

  /**
   * True when the mark is on for the selection: all selected text has it, or
   * for a caret, text typed next would get it.
   */
  isActive(markType: string): boolean {
    const { doc, selection, storedMarks } = this.state;
    if (selection.isCollapsed) {
      if (storedMarks) return storedMarks.some((m) => m.type === markType);
      const block = doc.blocks[findBlockIndex(doc, selection.anchor.blockId)];
      if (!block || selection.anchor.offset === 0) return false;
      const before = sliceBlockContent(block, selection.anchor.offset - 1, selection.anchor.offset);
      return before.some((n) => n.marks?.some((m) => m.type === markType));
    }
    const nodes = sliceDocument(doc, selection).flatMap((b) => b.content).filter((n) => n.text.length > 0);
    return nodes.length > 0 && nodes.every((n) => n.marks?.some((m) => m.type === markType));
  }

  /**
   * The color of the selected text ('text') or of its highlight
   * ('background'), or null when it has none or the colors differ. A
   * highlight without a color is 'yellow'. At a caret, the color of what is
   * typed next.
   */
  getActiveColor(kind: ColorKind): string | null {
    const type = kind === 'text' ? 'color' : 'highlight';
    const colorOf = (marks: InlineMark[] | undefined): string | null => {
      const mark = marks?.find((m) => m.type === type);
      if (!mark) return null;
      return normalizeColor(mark.attrs?.color) ?? (kind === 'background' ? 'yellow' : null);
    };
    const { doc, selection, storedMarks } = this.state;
    if (selection.isCollapsed) {
      if (storedMarks) return colorOf(storedMarks);
      const block = doc.blocks[findBlockIndex(doc, selection.anchor.blockId)];
      if (!block || selection.anchor.offset === 0) return null;
      return colorOf(sliceBlockContent(block, selection.anchor.offset - 1, selection.anchor.offset)[0]?.marks);
    }
    const nodes = sliceDocument(doc, selection).flatMap((b) => b.content).filter((n) => n.text.length > 0);
    const colors = new Set(nodes.map((n) => colorOf(n.marks)));
    return colors.size === 1 ? [...colors][0] : null;
  }

  /** The color of the table cell with the caret, or null. */
  getCellBackground(): string | null {
    const { doc, selection } = this.state;
    const block = doc.blocks[findBlockIndex(doc, selection.head.blockId)];
    return block?.type === 'table_cell' ? normalizeColor(block.attrs?.background) : null;
  }

  /** The line color of the table with the caret, or null for the default (or outside a table). */
  getTableBorder(): string | null {
    const table = tableAt(this.state.doc, this.state.selection.head.blockId);
    // The first cell decides, as it does when the table is drawn.
    return table ? normalizeColor(this.state.doc.blocks[table.start].attrs?.border) : null;
  }

  /** The selected image (the caret on it) with its settings, or null. */
  getSelectedImage(): { src: string; alt: string; size: ImageSize | null; align: ImageAlign } | null {
    const { doc, selection } = this.state;
    const block = doc.blocks[findBlockIndex(doc, selection.head.blockId)];
    if (block?.type !== 'image' || !selection.isCollapsed) return null;
    return {
      src: String(block.attrs?.src ?? ''),
      alt: typeof block.attrs?.alt === 'string' ? block.attrs.alt : '',
      size: normalizeImageSize(block.attrs?.size),
      align: normalizeImageAlign(block.attrs?.align) ?? 'left',
    };
  }

  /**
   * The alignment of the selected lines: 'left', 'center', 'right' or
   * 'justify', or null when they differ or none can be aligned (lists,
   * code, tables).
   */
  getTextAlign(): TextAlign | null {
    return selectionTextAlign(this.state.doc, this.state.selection);
  }

  /** True when the selection has a line that can be aligned (a paragraph, heading or quote). */
  canSetTextAlign(): boolean {
    return alignableIndexes(this.state.doc, this.state.selection).length > 0;
  }

  /** True when the caret is in a table. */
  isInTable(): boolean {
    const { doc, selection } = this.state;
    return doc.blocks[findBlockIndex(doc, selection.head.blockId)]?.type === 'table_cell';
  }

  /** The href shared by all selected text, or null if the selection is not one link. */
  getActiveLink(): string | null {
    const { anchor, head, isCollapsed } = this.state.selection;
    if (isCollapsed) return null;

    const blocks = this.state.doc.blocks;
    let fromIdx = findBlockIndex(this.state.doc, anchor.blockId);
    let toIdx = findBlockIndex(this.state.doc, head.blockId);
    let from = anchor;
    let to = head;
    if (fromIdx > toIdx || (fromIdx === toIdx && anchor.offset > head.offset)) {
      [fromIdx, toIdx, from, to] = [toIdx, fromIdx, head, anchor];
    }
    if (fromIdx === -1 || toIdx === -1) return null;

    let href: string | null = null;
    for (let i = fromIdx; i <= toIdx; i++) {
      const start = i === fromIdx ? from.offset : 0;
      const end = i === toIdx ? to.offset : getBlockText(blocks[i]).length;
      for (const node of sliceBlockContent(blocks[i], start, end)) {
        const link = node.marks?.find((m) => m.type === 'link')?.attrs?.href;
        if (typeof link !== 'string') return null;
        if (href !== null && link !== href) return null;
        href = link;
      }
    }
    return href;
  }

  getText(): string {
    return this.state.doc.blocks
      .map((block) => getBlockText(block))
      .join('\n');
  }

  getJSON(): DocumentData {
    return documentToJSON(this.state.doc);
  }

  /** The document as HTML, including plugin blocks and marks. */
  getHTML(): string {
    return documentToHTML(this.state.doc, { plugins: this.schema.plugins });
  }

  /** The document as Markdown, including plugin blocks and marks. */
  getMarkdown(): string {
    return documentToMarkdown(this.state.doc, { plugins: this.schema.plugins });
  }

  setJSON(json: any): void {
    const doc = documentFromJSON(json);
    this.state = EditorState.create({ doc, schema: this.schema });
    this.render();
    this.notifyUpdate();
    this.notifySelection();
  }

  focus(): void {
    this.container.focus();
    restoreDOMSelection(this.container, this.state.selection);
  }

  destroy(): void {
    for (const cleanup of this.cleanups.splice(0)) {
      try {
        cleanup();
      } catch (error) {
        this.reportError(error);
      }
    }
    this.events.emit('destroy', { editor: this });
    this.events.clear();
    for (const [name, listener] of this.domListeners) this.container.removeEventListener(name, listener);
    this.guard?.disconnect();
    this.controller?.destroy();
    this.container.replaceChildren();
    for (const [name, value] of this.originalAttributes) {
      if (value === null) this.container.removeAttribute(name);
      else this.container.setAttribute(name, value);
    }
    if (this.addedRootClass) this.container.classList.remove('levit-editor-root');
    this.container.classList.remove('levit-image-selected');
  }
}

function sameSelection(a: EditorSelection, b: EditorSelection): boolean {
  return (
    a.anchor.blockId === b.anchor.blockId &&
    a.anchor.offset === b.anchor.offset &&
    a.head.blockId === b.head.blockId &&
    a.head.offset === b.head.offset
  );
}

export function createLevitEditor(element: HTMLElement, options: Omit<EditorOptions, 'element'> = {}): LevitEditor {
  return new LevitEditor({ ...options, element });
}
