// @ts-check
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

/** Basis-Pfad der Website, z. B. `/bitcoin/`; gesetzt, sobald Astro die Konfiguration (samt `--base`) kennt. */
let base = '/';

/** @type {import('astro').AstroIntegration} */
const readBase = {
  name: 'read-base',
  hooks: {
    'astro:config:setup': ({ config }) => {
      base = config.base;
    },
  },
};

/** @param {unknown} value */
const prefixed = (value) =>
  typeof value === 'string' && /^\/(?!\/)/.test(value) ? base.replace(/\/$/, '') + value : value;

/** Rehype-Plugin: interne Links und Bilder in den Kapiteln (Markdown und JSX) bekommen den Basis-Pfad. */
function rehypeBase() {
  /** @param {any} node */
  const walk = (node) => {
    for (const key of ['href', 'src']) {
      if (node.properties?.[key]) node.properties[key] = prefixed(node.properties[key]);
    }
    for (const attr of node.attributes ?? []) {
      if (attr.name === 'href' || attr.name === 'src') attr.value = prefixed(attr.value);
    }
    node.children?.forEach(walk);
  };
  return walk;
}

// https://astro.build/config
export default defineConfig({
  site: 'https://example.invalid',
  integrations: [readBase, svelte(), mdx()],
  markdown: {
    // Astro 7 nutzt standardmäßig Sätteri; für remark-math/KaTeX wird der unified-Prozessor gesetzt.
    processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex, rehypeBase] }),
    // Code-Blöcke im hellen Modus hell; die dunklen Farben schaltet global.css per --shiki-dark um.
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' } },
  },
});
