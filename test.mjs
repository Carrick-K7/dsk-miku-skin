import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const clientPath = fileURLToPath(new URL('./lib/client.js', import.meta.url));
const clientSource = readFileSync(clientPath, 'utf8');

function createDom(initialIcons = []) {
  const headChildren = [];
  function makeElement(tag, attrs = {}) {
    const map = new Map(Object.entries(attrs));
    const el = {
      tagName: tag.toUpperCase(),
      dataset: {},
      textContent: '',
      get rel() { return map.get('rel') ?? ''; },
      set rel(v) { map.set('rel', String(v)); },
      getAttribute(k) { return map.has(k) ? map.get(k) : null; },
      setAttribute(k, v) { map.set(k, String(v)); },
      removeAttribute(k) { map.delete(k); },
      remove() {
        const idx = headChildren.indexOf(el);
        if (idx >= 0) headChildren.splice(idx, 1);
      },
    };
    return el;
  }
  for (const attrs of initialIcons) {
    headChildren.push(makeElement('link', { rel: 'icon', ...attrs }));
  }
  const document = {
    head: {
      children: headChildren,
      appendChild(el) { headChildren.push(el); return el; },
    },
    createElement(tag) { return makeElement(tag); },
    querySelectorAll(sel) {
      if (sel === 'link[rel="icon"]') {
        return headChildren.filter(el => el.tagName === 'LINK' && el.getAttribute('rel') === 'icon');
      }
      return [];
    },
  };
  let exported;
  const window = {
    __ModuleLoader__: {
      load(reg) {
        assert.equal(reg.id, 'dsk-miku-skin');
        exported = reg.factory();
      },
    },
  };
  runInNewContext(clientSource, { window, document }, { filename: clientPath });
  return { document, headChildren, apply: exported.apply };
}

function mount(apply) {
  let cleanup;
  apply({
    effect(fn) {
      cleanup = fn();
      return cleanup;
    },
  });
  return () => cleanup?.();
}

test('replaces and restores both dark and light color-scheme favicons on DSH 0.3+', () => {
  const dom = createDom([
    { media: '(prefers-color-scheme: light)', href: '/favicon-light.svg' },
    { media: '(prefers-color-scheme: dark)', href: '/favicon-dark.svg' },
  ]);
  const dispose = mount(dom.apply);
  const icons = dom.document.querySelectorAll('link[rel="icon"]');
  assert.equal(icons.length, 2);
  for (const icon of icons) {
    assert.match(icon.getAttribute('href'), /^data:image\/svg\+xml,.*39c5bb/);
  }
  assert.equal(dom.headChildren.filter(el => el.tagName === 'STYLE' && el.dataset.plugin === 'dsk-miku-skin').length, 1);

  dispose();
  assert.equal(icons[0].getAttribute('href'), '/favicon-light.svg');
  assert.equal(icons[1].getAttribute('href'), '/favicon-dark.svg');
  assert.equal(dom.headChildren.filter(el => el.tagName === 'STYLE').length, 0);
});

test('creates a favicon link when absent and removes it on dispose', () => {
  const dom = createDom([]);
  const dispose = mount(dom.apply);
  assert.equal(dom.document.querySelectorAll('link[rel="icon"]').length, 1);
  dispose();
  assert.equal(dom.document.querySelectorAll('link[rel="icon"]').length, 0);
});

test('ref-counts concurrent mounts and preserves foreign favicon overrides on dispose', () => {
  const dom = createDom([{ href: '/original.svg' }]);
  const d1 = mount(dom.apply);
  const d2 = mount(dom.apply);
  const icon = dom.document.querySelectorAll('link[rel="icon"]')[0];
  d1();
  assert.match(icon.getAttribute('href'), /39c5bb/, 'first dispose must keep skin mounted while second user active');
  icon.setAttribute('href', '/other-plugin.svg');
  d2();
  assert.equal(icon.getAttribute('href'), '/other-plugin.svg', 'must not overwrite foreign favicon');
});
