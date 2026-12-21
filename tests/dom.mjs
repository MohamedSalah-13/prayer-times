// A small stand-in for the browser: enough of the DOM to run the page's own scripts in Node.js without dependencies.
// It parses index.html, runs every script in the order of its tags, and moves time only when a test asks.
// Drawing calls and attributes are checked as they happen, so a NaN or an undefined value fails the test that caused it.
// It does no layout and reads no CSS. How the page looks is still checked in a real browser.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const VOID = new Set(['meta', 'link', 'br', 'input', 'img', 'hr']);
const SVG = 'http://www.w3.org/2000/svg', HTML = 'http://www.w3.org/1999/xhtml';
const FLAGS = ['hidden', 'disabled', 'multiple', 'required', 'autofocus', 'readOnly'];
const TEXTS = { id: 'id', title: 'title', type: 'type', href: 'href', min: 'min', max: 'max', step: 'step', name: 'name', scope: 'scope', placeholder: 'placeholder',
  htmlFor: 'for', dir: 'dir', lang: 'lang', role: 'role', download: 'download', src: 'src', accept: 'accept', autocomplete: 'autocomplete', inputMode: 'inputmode' };
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const decode = text => text.replace(/&(#x?[\da-f]+|\w+);/gi, (all, name) => name[0] === '#'
  ? String.fromCodePoint(/^#x/i.test(name) ? parseInt(name.slice(2), 16) : +name.slice(1)) : ENTITIES[name] ?? all);
const encode = text => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const BROKEN = /NaN|undefined|Infinity|\[object /;

class Node {
  parentNode = null; childNodes = [];
  constructor(document) { this.ownerDocument = document }
  get parentElement() { return this.parentNode instanceof Element ? this.parentNode : null }
  get isConnected() { return this === this.ownerDocument || !!this.parentNode?.isConnected }
  contains(node) { for (; node; node = node.parentNode) if (node === this) return true; return false }
  remove() {
    const list = this.parentNode?.childNodes;
    if (list) list.splice(list.indexOf(this), 1);
    this.parentNode = null;
  }
  get textContent() { return this.childNodes.map(node => node.textContent).join('') }
  set textContent(value) { this.replaceChildren(...value == null || value === '' ? [] : [String(value)]) }
  insert(at, nodes) {
    for (const item of nodes) {
      const node = item instanceof Node ? item : new Text(this.ownerDocument, String(item));
      if (node.contains(this)) throw new Error('A node cannot go inside itself');
      const before = this.childNodes[at];
      node.remove();
      at = before ? this.childNodes.indexOf(before) : this.childNodes.length;
      this.childNodes.splice(at++, 0, node);
      node.parentNode = this;
    }
  }
  append(...nodes) { this.insert(this.childNodes.length, nodes) }
  prepend(...nodes) { this.insert(0, nodes) }
  replaceChildren(...nodes) { while (this.childNodes.length) this.childNodes[0].remove(); this.append(...nodes) }
  before(...nodes) { this.parentNode.insert(this.parentNode.childNodes.indexOf(this), nodes) }
  after(...nodes) { this.parentNode.insert(this.parentNode.childNodes.indexOf(this) + 1, nodes) }
  get children() { return this.childNodes.filter(node => node instanceof Element) }
  get firstElementChild() { return this.children[0] ?? null }
  get lastElementChild() { return this.children.at(-1) ?? null }
  *walk() { for (const child of this.children) { yield child; yield* child.walk() } }
  querySelectorAll(selector) { const test = compile(selector); return [...this.walk()].filter(test) }
  querySelector(selector) { const test = compile(selector); for (const node of this.walk()) if (test(node)) return node; return null }

  // Events run the handler property first, then the listeners, and bubble unless they say otherwise.
  listeners = {};
  addEventListener(type, run) { (this.listeners[type] ??= new Set()).add(run) }
  removeEventListener(type, run) { this.listeners[type]?.delete(run) }
  fire(type, details = {}, bubbles = true) {
    const event = { type, target: this, bubbles, defaultPrevented: false, stopped: false,
      preventDefault() { this.defaultPrevented = true }, stopPropagation() { this.stopped = true }, ...details };
    for (let node = this; node && !event.stopped; node = bubbles ? node.parentNode ?? (node.defaultView || null) : null) {
      event.currentTarget = node;
      if (node['on' + type]?.call(node, event) === false) event.preventDefault();
      for (const run of [...node.listeners?.[type] || []]) run.call(node, event);
    }
    return event;
  }
}

class Text extends Node {
  constructor(document, data) {
    super(document);
    if (BROKEN.test(data)) throw new Error(`Broken text on the page: ${data}`);
    this.data = data;
  }
  get textContent() { return this.data }
  cloneNode() { return new Text(this.ownerDocument, this.data) }
}

class Element extends Node {
  constructor(document, tag, namespace = HTML) {
    super(document);
    Object.assign(this, { localName: tag, tagName: namespace === HTML ? tag.toUpperCase() : tag, namespaceURI: namespace, attributes: new Map() });
    this.style = new Proxy({ setProperty(name, value) { this[name] = check(value, `style ${name}`) }, getPropertyValue(name) { return this[name] ?? '' } },
      { set: (style, name, value) => { style[name] = check(value, `style ${String(name)}`); return true } });
    this.dataset = new Proxy({}, {
      get: (_, name) => this.getAttribute('data-' + kebab(name)) ?? undefined, has: (_, name) => this.hasAttribute('data-' + kebab(name)),
      set: (_, name, value) => { this.setAttribute('data-' + kebab(name), value); return true },
      deleteProperty: (_, name) => { this.removeAttribute('data-' + kebab(name)); return true },
    });
    this.classList = {
      contains: name => this.classes.includes(name), add: (...names) => { this.classes = [...new Set([...this.classes, ...names])] },
      remove: (...names) => { this.classes = this.classes.filter(name => !names.includes(name)) },
      toggle: (name, on = !this.classes.includes(name)) => { this.classList[on ? 'add' : 'remove'](name); return on },
    };
  }
  get classes() { return (this.getAttribute('class') || '').split(/\s+/).filter(Boolean) }
  set classes(names) { this.setAttribute('class', names.join(' ')) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  hasAttribute(name) { return this.attributes.has(name) }
  setAttribute(name, value) { this.keep(name, check(String(value), `<${this.localName} ${name}>`)) }
  // Elements are remembered by id, since the scripts ask for them all the time.
  keep(name, value) {
    this.attributes.set(name, value);
    if (name === 'id') this.ownerDocument.named.set(value, [...this.ownerDocument.named.get(value) || [], this]);
  }
  removeAttribute(name) { this.attributes.delete(name) }
  toggleAttribute(name, on = !this.hasAttribute(name)) { on ? this.setAttribute(name, '') : this.removeAttribute(name); return on }
  matches(selector) { return compile(selector)(this) }
  closest(selector) { const test = compile(selector); for (let node = this; node instanceof Element; node = node.parentNode) if (test(node)) return node; return null }
  cloneNode(deep) {
    const copy = this.ownerDocument.createElementNS(this.namespaceURI, this.localName);
    for (const [name, value] of this.attributes) copy.keep(name, value);
    if (deep) copy.append(...this.childNodes.map(node => node.cloneNode(true)));
    return copy;
  }
  get outerHTML() {
    const inside = this.childNodes.map(node => node.outerHTML ?? encode(node.data)).join('');
    return `<${this.localName}${[...this.attributes].map(([name, value]) => ` ${name}="${encode(value)}"`).join('')}>${inside}</${this.localName}>`;
  }
  // One size for everything: the tests check numbers, not layout.
  getBoundingClientRect() { return { left: 0, top: 0, right: 800, bottom: 400, x: 0, y: 0, width: 800, height: 400 } }
  get clientWidth() { return 800 } get offsetWidth() { return 120 } get offsetHeight() { return 40 } get clientHeight() { return 400 }
  scrollIntoView() { this.ownerDocument.scrolledTo = this }
  setPointerCapture() {}
  focus() {
    const { activeElement } = this.ownerDocument;
    if (activeElement === this || this.disabled) return;
    if (activeElement !== this.ownerDocument.body) activeElement.blur();
    this.ownerDocument.activeElement = this;
    this.fire('focus', {}, false); this.fire('focusin');
  }
  blur() {
    if (this.ownerDocument.activeElement !== this) return;
    this.ownerDocument.activeElement = this.ownerDocument.body;
    this.fire('blur', {}, false);
  }
  click() {
    if (this.disabled) return;
    const box = this.localName === 'input' && this.type === 'checkbox';
    if (box) this.checked = !this.checked;
    const event = this.fire('click', { clientX: 400, clientY: 200 });
    if (box) { this.fire('input'); this.fire('change') }
    if (event.defaultPrevented) return;
    if (this.localName === 'summary') this.parentElement.open = !this.parentElement.open;
    if (this.localName === 'a' && this.hasAttribute('download')) this.ownerDocument.downloads.push({ name: this.getAttribute('download'), url: this.getAttribute('href') });
    if (this.localName === 'button' && this.type === 'submit') this.closest('form')?.fire('submit');
  }
}
const kebab = name => String(name).replace(/[A-Z]/g, c => '-' + c.toLowerCase());
function check(value, where) {
  if (typeof value === 'number' && !Number.isFinite(value) || BROKEN.test(String(value))) throw new Error(`Broken value for ${where}: ${value}`);
  return value;
}
for (const [property, attribute] of Object.entries(TEXTS)) Object.defineProperty(Element.prototype, property, {
  get() { return this.getAttribute(attribute) ?? '' }, set(value) { this.setAttribute(attribute, value) },
});
for (const property of FLAGS) Object.defineProperty(Element.prototype, property, {
  get() { return this.hasAttribute(property.toLowerCase()) }, set(value) { this.toggleAttribute(property.toLowerCase(), !!value) },
});
for (const property of ['colSpan', 'rowSpan']) Object.defineProperty(Element.prototype, property, {
  get() { return +(this.getAttribute(property.toLowerCase()) ?? 1) }, set(value) { this.setAttribute(property.toLowerCase(), value) },
});
for (const type of ['click', 'change', 'input', 'submit', 'keydown', 'blur', 'focus', 'toggle', 'close', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave'])
  Object.defineProperty(Element.prototype, 'on' + type, { value: null, writable: true });

class HTMLElement extends Element {
  get className() { return this.getAttribute('class') ?? '' } set className(value) { this.setAttribute('class', value) }
}
class SVGElement extends Element {
  get className() { return { baseVal: this.getAttribute('class') ?? '' } }
  get viewBox() {
    const [x, y, width, height] = this.getAttribute('viewBox').split(/[\s,]+/).map(Number);
    return { baseVal: { x, y, width, height } };
  }
}
class Input extends HTMLElement {
  get type() { return this.getAttribute('type') ?? 'text' } set type(value) { this.setAttribute('type', value) }
  get checked() { return this.on ?? this.hasAttribute('checked') } set checked(value) { this.on = !!value }
  get value() {
    if (this.type === 'checkbox') return this.getAttribute('value') ?? 'on';
    return this.text ?? this.clean(this.getAttribute('value') ?? '');
  }
  set value(value) { this.bad = false; this.text = this.clean(check(value, `#${this.id}`) == null ? '' : String(value)) }
  // A number field turns bad text into nothing, and a range always holds a number within its limits and on its step.
  clean(text) {
    if (this.type === 'date') return /^\d{4}-\d\d-\d\d$/.test(text) ? text : '';
    if (this.type === 'number') return text.trim() && Number.isFinite(+text) ? text : '';
    if (this.type !== 'range') return text;
    const min = +(this.min || 0), max = +(this.max || 100), step = this.step === 'any' ? 0 : +(this.step || 1);
    let value = text.trim() && Number.isFinite(+text) ? +text : (min + max) / 2;
    value = Math.max(min, Math.min(max, value));
    if (step) value = min + Math.round((value - min) / step) * step;
    return String(+Math.min(max, value).toFixed(8));
  }
  get valueAsNumber() { return this.value === '' ? NaN : this.type === 'date' ? Date.parse(this.value) : +this.value }
  set valueAsNumber(value) { this.value = value }
  get validity() {
    const n = this.valueAsNumber, rangeUnderflow = this.min !== '' && (this.type === 'date' ? this.value < this.min && this.value !== '' : n < +this.min);
    const rangeOverflow = this.max !== '' && (this.type === 'date' ? this.value > this.max : n > +this.max), badInput = !!this.bad;
    const steps = (n - +(this.min || 0)) / +(this.step || 1), valueMissing = this.required && this.value === '';
    const stepMismatch = this.type === 'number' && this.step !== 'any' && Math.abs(steps - Math.round(steps)) > 1e-9;
    return { badInput, rangeUnderflow, rangeOverflow, stepMismatch, valueMissing, valid: ![badInput, rangeUnderflow, rangeOverflow, stepMismatch, valueMissing].includes(true) };
  }
  checkValidity() { return this.validity.valid }
  reportValidity() { return this.validity.valid }
  select() {}
}
class TextArea extends HTMLElement {
  get value() { return this.text ?? this.textContent } set value(value) { this.text = String(value) }
  select() {}
}
class Button extends HTMLElement {
  get type() { return this.getAttribute('type') ?? 'submit' } set type(value) { this.setAttribute('type', value) }
  get value() { return this.getAttribute('value') ?? '' } set value(value) { this.setAttribute('value', value) }
}
class Option extends HTMLElement {
  get value() { return this.getAttribute('value') ?? this.textContent } set value(value) { this.setAttribute('value', value) }
  get text() { return this.textContent }
  get selected() { return this.closest('select')?.selected === this } set selected(value) { if (value) this.closest('select').picked = this }
}
class Select extends HTMLElement {
  get options() { return this.querySelectorAll('option') }
  get selected() {
    const { options } = this;
    if (this.none) return null;
    return options.includes(this.picked) ? this.picked : options.find(option => option.hasAttribute('selected')) ?? options[0] ?? null;
  }
  get selectedOptions() { return this.selected ? [this.selected] : [] }
  get selectedIndex() { return this.options.indexOf(this.selected) }
  get value() { return this.selected?.value ?? '' }
  set value(value) { this.picked = this.options.find(option => option.value === String(value)) ?? null; this.none = !this.picked }
}
class Details extends HTMLElement {
  get open() { return this.hasAttribute('open') }
  set open(value) {
    if (this.open === !!value) return;
    this.toggleAttribute('open', !!value);
    this.ownerDocument.defaultView.setTimeout(() => this.fire('toggle', {}, false), 0);
  }
}
class Dialog extends HTMLElement {
  get open() { return this.hasAttribute('open') }
  showModal() { if (this.open) throw new Error('The dialog is already open'); this.setAttribute('open', '') }
  close() { if (this.open) { this.removeAttribute('open'); this.fire('close', {}, false) } }
}
class Section extends HTMLElement { get rows() { return this.children.filter(child => child.localName === 'tr') } }
class Table extends HTMLElement {
  part(tag) { return this.children.filter(child => child.localName === tag) }
  get tHead() { return this.part('thead')[0] ?? null } get tFoot() { return this.part('tfoot')[0] ?? null } get tBodies() { return this.part('tbody') }
  get rows() { return [...this.part('thead'), ...this.tBodies, ...this.part('tfoot')].flatMap(part => part.rows) }
}
class Row extends HTMLElement {
  get cells() { return this.children }
  get sectionRowIndex() { return this.parentElement.rows.indexOf(this) }
  get rowIndex() { return this.closest('table').rows.indexOf(this) }
}
class Canvas extends HTMLElement {
  get width() { return +(this.getAttribute('width') ?? 300) } set width(value) { this.setAttribute('width', value) }
  get height() { return +(this.getAttribute('height') ?? 150) } set height(value) { this.setAttribute('height', value) }
  getContext() { return this.context ??= drawing(this) }
  toBlob(done, type) { this.ownerDocument.defaultView.setTimeout(() => done(new Blob(['png'], { type })), 0) }
}
// Every method of the drawing context accepts only finite numbers.
function drawing(canvas) {
  const own = {
    canvas, calls: 0, measureText: text => ({ width: String(text).length * 7 }), createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => own.createImageData(w, h),
    createRadialGradient: (...args) => (args.forEach(value => check(value, 'a gradient')), { addColorStop: offset => check(offset, 'a colour stop') }),
  };
  return new Proxy(own, {
    get: (_, name) => name in own ? own[name] : (...args) => { args.forEach(value => check(typeof value === 'object' ? 0 : value, `canvas ${String(name)}`)); own.calls++ },
    set: (_, name, value) => { own[name] = check(typeof value === 'object' ? '' : value, `canvas ${String(name)}`); return true },
  });
}
const TAGS = { input: Input, textarea: TextArea, button: Button, option: Option, select: Select, details: Details, dialog: Dialog, table: Table, thead: Section, tbody: Section, tfoot: Section, tr: Row, canvas: Canvas };

// Selectors: tags, #id, .class, [attribute] with = and ^=, :checked, :first-of-type, :not(), and the space, > and + between them.
const compiled = new Map();
function compile(selector) {
  if (!compiled.has(selector)) compiled.set(selector, (tests => node => tests.some(test => test(node)))(selector.split(/,(?![^(]*\))/).map(chain)));
  return compiled.get(selector);
}
function chain(text) {
  const parts = text.trim().replace(/\s*([>+])\s*(?![^\[]*\])/g, ' $1 ').split(/\s+(?![^\[]*\])/);
  let test = simple(parts.shift());
  while (parts.length) {
    const link = '>+'.includes(parts[0]) ? parts.shift() : ' ', left = test, right = simple(parts.shift());
    test = node => right(node) && (link === '>' ? !!node.parentElement && left(node.parentElement)
      : link === '+' ? (list => list.indexOf(node) > 0 && left(list[list.indexOf(node) - 1]))(node.parentNode.children)
      : (() => { for (let up = node.parentElement; up; up = up.parentElement) if (left(up)) return true; return false })());
  }
  return test;
}
function simple(text) {
  const tests = [], rest = text.replace(/^\*|^[a-z][\w-]*|#[\w-]+|\.[\w-]+|\[([\w-]+)(?:(\^?=)"?([^"\]]*)"?)?\]|:not\(([^)]+)\)|:checked|:first-of-type/gi, (part, name, operator, value, inner) => {
    if (part === '*') tests.push(() => true);
    else if (part[0] === '#') tests.push(node => node.id === part.slice(1));
    else if (part[0] === '.') tests.push(node => node.classes.includes(part.slice(1)));
    else if (name) tests.push(node => { const has = node.getAttribute(name); return has !== null && (!operator || (operator === '=' ? has === value : has.startsWith(value))) });
    else if (inner) { const not = compile(inner); tests.push(node => !not(node)) }
    else if (part === ':checked') tests.push(node => !!node.checked);
    else if (part === ':first-of-type') tests.push(node => node.parentNode.children.find(child => child.localName === node.localName) === node);
    else tests.push(node => node.localName === part);
    return '';
  });
  if (rest || !tests.length) throw new Error(`Selector not supported by the stand-in: ${text}`);
  return node => tests.every(test => test(node));
}

// The page closes every tag that needs closing, so a mismatch here is a mistake in index.html.
function parse(document, html) {
  const stack = [document], top = () => stack.at(-1);
  for (const [, comment, close, open, attributes, text] of html.matchAll(/(<!--[\s\S]*?-->|<!doctype[^>]*>)|<\/([\w-]+)>|<([\w-]+)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/gi)) {
    if (comment) continue;
    if (close) { if (top().localName !== close) throw new Error(`</${close}> closes <${top().localName}>`); stack.pop() }
    else if (open) {
      const element = document.createElementNS(open === 'svg' || top().namespaceURI === SVG ? SVG : HTML, open);
      for (const [, name, , quoted, bare] of attributes.matchAll(/([^\s=/]+)(=(?:"([^"]*)"|([^\s"]+)))?/g)) element.keep(name, decode(quoted ?? bare ?? ''));
      top().append(element);
      if (!VOID.has(open) && !attributes.endsWith('/')) stack.push(element);
    } else top().append(new Text(document, decode(text)));
  }
  if (stack.length > 1) throw new Error(`<${top().localName}> is never closed`);
}

// Opens the page. now is the moment on the device in ms, hash the link, stored what the device keeps, and answer replies to the search service.
export function open({ hash = '', now = Date.UTC(2026, 11, 21, 9), stored = {}, answer = () => { throw new TypeError('offline') }, position } = {}) {
  const document = new Node(), blobs = new Map(), timers = new Map(), requests = [], store = new Map(Object.entries(stored)), observers = [];
  let time = now, last = 0;
  document.ownerDocument = document;
  Object.assign(document, {
    downloads: [], hidden: false, title: '',
    createElementNS: (namespace, tag) => namespace === SVG ? new SVGElement(document, tag, SVG) : new (TAGS[tag] || HTMLElement)(document, tag),
    createElement: tag => document.createElementNS(HTML, tag),
    named: new Map(), getElementById: id => document.named.get(id)?.find(node => node.isConnected && node.id === id) ?? null,
  });
  const window = Object.assign(new Node(document), {
    document, URLSearchParams, Blob, AbortController, AbortSignal, TextEncoder, TextDecoder, console, innerHeight: 800, innerWidth: 1000, scrollY: 0, printed: 0,
    location: { hash, href: 'https://example.test/' + hash, pathname: '/', search: '', origin: 'https://example.test', protocol: 'https:' },
    history: { replaceState: (state, title, url) => { window.location.hash = url.includes('#') ? url.slice(url.indexOf('#')) : '' } },
    navigator: { language: 'ar', geolocation: { getCurrentPosition: (done, fail) => position ? done({ coords: position }) : fail({ code: 1 }) } },
    localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key) },
    URL: { createObjectURL: blob => { const url = `blob:${blobs.size}`; blobs.set(url, blob); return url }, revokeObjectURL() {} },
    setTimeout: (run, wait = 0, ...args) => { timers.set(++last, { at: time + Math.max(0, wait), run: () => run(...args) }); return last },
    setInterval: (run, wait) => { const id = ++last; timers.set(id, { at: time + wait, every: wait, run }); return id },
    clearTimeout: id => timers.delete(id), clearInterval: id => timers.delete(id), cancelAnimationFrame: id => timers.delete(id),
    requestAnimationFrame: run => window.setTimeout(() => run(time), 16),
    getComputedStyle: element => ({ color: '#123456', getPropertyValue: name => name.startsWith('--') ? '#123456' : name === 'font-size' ? '14px' : element.getAttribute(name) ?? '' }),
    ResizeObserver: class { constructor(run) { this.run = run; this.targets = []; observers.push(this) } observe(target) { this.targets.push(target) } disconnect() {} },
    XMLSerializer: class { serializeToString(node) { return node.outerHTML } },
    Image: class { naturalWidth = 460; naturalHeight = 300; async decode() { if (!blobs.has(this.src)) throw new Error('No such image') } },
    fetch: async (url, options) => { requests.push(url); const body = await answer(new URL(url)); options?.signal?.throwIfAborted(); return { ok: true, status: 200, json: async () => body } },
    print: () => { window.printed++; window.sheets = document.getElementById('printSheets').textContent; window.fire('afterprint') },
    scrollTo() {},
  });
  window.window = window.self = window.globalThis = window;
  document.defaultView = window;
  parse(document, readFileSync(new URL('index.html', root), 'utf8'));
  document.documentElement = document.children[0];
  document.body = document.querySelector('body');
  document.activeElement = document.body;

  const context = vm.createContext(window);
  context.clock = () => time;
  vm.runInContext('Date = class extends Date { constructor(...args) { args.length ? super(...args) : super(clock()) } static now() { return clock() } }', context);
  for (const script of document.querySelectorAll('script')) if (script.src) vm.runInContext(readFileSync(new URL(script.src, root), 'utf8'), context, { filename: script.src });

  // Time passes only here. Promises settle between the timers.
  async function wait(ms = 100) {
    const end = time + ms;
    for (;;) {
      for (let i = 0; i < 12; i++) await null;
      await new Promise(setImmediate);
      const [id, next] = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0] || [];
      if (!next) break;
      time = Math.max(time, next.at);
      if (next.every) next.at = time + next.every; else timers.delete(id);
      next.run();
    }
    time = end;
  }
  const $ = id => { const node = document.getElementById(id); if (!node) throw new Error(`No #${id} on the page`); return node };
  return {
    window, document, $, wait, requests, store, downloads: document.downloads, blobs,
    get: expression => vm.runInContext(expression, context),
    // What a person does: writes in a field and leaves it, or drags a slider.
    async type(id, value) {
      const field = $(id);
      if (field.disabled) throw new Error(`#${id} is disabled`);
      field.focus(); field.value = value;
      if (field instanceof Input && field.type === 'number' && field.value === '' && value !== '') field.bad = true;
      field.fire('input'); field.fire('change'); field.blur();
      await wait(40);
    },
    async click(target) {
      const node = typeof target === 'string' ? $(target) : target;
      if (node.disabled) throw new Error(`${node.outerHTML.slice(0, 80)} is disabled`);
      node.focus(); node.click();
      await wait(40);
    },
    async resize(width) { for (const { run, targets } of observers) run(targets.map(target => ({ target, contentRect: { width, height: 400 } }))); await wait(40) },
    saved: async () => { const file = document.downloads.at(-1); return { name: file.name, type: blobs.get(file.url).type, text: await blobs.get(file.url).text() } },
  };
}
