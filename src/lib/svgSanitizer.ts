import createDOMPurify from 'dompurify';

type DomPurifyInstance = ReturnType<typeof createDOMPurify>;
type DomPurifyWindow = Parameters<typeof createDOMPurify>[0];

const MAX_SVG_BYTES = 512 * 1024;
const UNSAFE_URI_ATTRS = ['href', 'xlink:href', 'src', 'poster', 'action', 'formaction'] as const;

const FORBIDDEN_SVG_TAGS = [
  'script',
  'foreignObject',
  'iframe',
  'object',
  'embed',
  'applet',
  'link',
  'meta',
  'base',
  'audio',
  'video',
  'animate',
  'set',
  'animateMotion',
  'animateTransform',
];

let cachedNodePurify: DomPurifyInstance | null = null;
let cachedBrowserPurify: DomPurifyInstance | null = null;
let overrideDomWindow: DomPurifyWindow | null = null;
let linkedomPatched = false;

export function configureSvgSanitizerDom(domWindow: DomPurifyWindow): void {
  overrideDomWindow = domWindow;
  cachedNodePurify = null;
}

function getNodeWindow(): DomPurifyWindow {
  const proc = (globalThis as {
    process?: {
      getBuiltinModule?: (name: string) => {
        createRequire?: (url: string) => (id: string) => {
          parseHTML?: (html: string) => {
            window: DomPurifyWindow;
            document: Document & {
              implementation: { createHTMLDocument: (title?: string) => Document };
              createNodeIterator: (root: Node, whatToShow?: number) => NodeIterator;
            };
            Element: typeof Element;
            Node: typeof Node;
            HTMLTemplateElement: typeof HTMLTemplateElement;
            MutationObserver: typeof MutationObserver;
          };
        };
      };
    };
  }).process;

  const moduleBuiltin = proc?.getBuiltinModule?.('module');
  if (moduleBuiltin?.createRequire) {
    const req = moduleBuiltin.createRequire(import.meta.url);
    const linkedom = req('linkedom');
    if (linkedom?.parseHTML) {
      const parseHTML = linkedom.parseHTML;
      const base = parseHTML('<!doctype html><html><body></body></html>');

      // Ensure WebIDL prototype accessors required by DOMPurify's lookupGetter/lookupAccessor work in linkedom
      if (!linkedomPatched) {
        linkedomPatched = true;
        for (const prop of ['parentNode', 'nodeType', 'ownerDocument'] as const) {
          const map = new WeakMap<object, unknown>();
          Object.defineProperty(base.Node.prototype, prop, {
            configurable: true,
            get() {
              return map.has(this) ? map.get(this) : null;
            },
            set(v: unknown) {
              map.set(this, v);
            },
          });
        }
        const origNsDesc = Object.getOwnPropertyDescriptor(base.Element.prototype, 'namespaceURI');
        if (origNsDesc?.get) {
          const origGet = origNsDesc.get;
          Object.defineProperty(base.Element.prototype, 'namespaceURI', {
            configurable: true,
            get() {
              return 'ownerSVGElement' in (this as object)
                ? 'http://www.w3.org/2000/svg'
                : origGet.call(this);
            },
          });
        }
      }

      const fresh = parseHTML('<!doctype html><html><body></body></html>');
      fresh.document.implementation = {
        ...(fresh.document.implementation || {}),
        createHTMLDocument: () => parseHTML('<!doctype html><html><body></body></html>').document,
      } as DOMImplementation;
      const origCreateIterator = fresh.document.createNodeIterator;
      fresh.document.createNodeIterator = function (root: Node, whatToShow?: number) {
        const owner =
          this && typeof (this as Document).createTreeWalker === 'function'
            ? this
            : root?.ownerDocument || fresh.document;
        return origCreateIterator.call(owner, root, whatToShow);
      };

      const nodeFilterShim = {
        SHOW_ELEMENT: 1,
        SHOW_TEXT: 4,
        SHOW_PROCESSING_INSTRUCTION: 64,
        SHOW_COMMENT: 128,
        SHOW_CDATA_SECTION: 8,
        FILTER_ACCEPT: 1,
        FILTER_REJECT: 2,
        FILTER_SKIP: 3,
      };

      const shimWindow = {
        document: fresh.document,
        Element: fresh.Element,
        Node: fresh.Node,
        HTMLTemplateElement: fresh.HTMLTemplateElement,
        MutationObserver: fresh.MutationObserver,
        NodeFilter: nodeFilterShim,
        DOMParser: class {
          parseFromString(str: string, type: string): Document {
            if (type === 'text/html') {
              return parseHTML(`<!doctype html><html><head></head><body>${str}</body></html>`).document;
            }
            return parseHTML(str).document;
          }
        },
      };
      return shimWindow as unknown as DomPurifyWindow;
    }
  }
  throw new Error('SVG_SANITIZER_UNAVAILABLE');
}

function sanitizeSvgStyleCss(cssText: string): string {
  return cssText
    .replace(/@import\b[^;\n]*(?:;|$)/gi, '')
    .replace(/@charset\b[^;\n]*(?:;|$)/gi, '')
    .replace(/(?:expression|-moz-binding|behavior)\s*\([^)]*\)/gi, 'none')
    .replace(/behavior\s*:[^;}]+/gi, '')
    .replace(/-moz-binding\s*:[^;}]+/gi, '')
    .replace(/url\s*\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (_m, _q, target: string) => {
      const trimmed = target.replace(/[\u0000-\u0020]+/g, '').trim();
      return /^#[a-zA-Z_][\w.:-]*$/.test(trimmed) ? `url(${trimmed})` : 'none';
    })
    .replace(/(?:javascript|vbscript)\s*:/gi, '');
}

function configureInstance(purify: DomPurifyInstance): DomPurifyInstance {
  if (!purify.isSupported) {
    throw new Error('SVG_SANITIZER_UNAVAILABLE');
  }
  purify.removeAllHooks();
  purify.addHook('afterSanitizeElements', (node) => {
    if (node.nodeName?.toLowerCase() === 'style' && node.textContent) {
      node.textContent = sanitizeSvgStyleCss(node.textContent);
    }
  });
  purify.addHook('afterSanitizeAttributes', (node) => {
    for (const attr of UNSAFE_URI_ATTRS) {
      if (!node.hasAttribute(attr)) continue;
      const val = (node.getAttribute(attr) || '').replace(/[\u0000-\u0020]+/g, '').trim();
      // Only allow intra-document fragment references (e.g. #grad1); drop external/data/script URIs
      if (!/^#[a-zA-Z_][\w.:-]*$/.test(val)) {
        node.removeAttribute(attr);
      } else {
        node.setAttribute(attr, val);
      }
    }

    const styleVal = node.getAttribute('style');
    if (styleVal) {
      node.setAttribute('style', sanitizeSvgStyleCss(styleVal));
    }

    for (const attrName of Array.from(node.attributes)) {
      if (attrName.name.toLowerCase().startsWith('on')) {
        node.removeAttribute(attrName.name);
      }
      if (/url\s*\(/i.test(attrName.value) && !/url\s*\(\s*['"]?#[a-zA-Z_][\w.:-]*['"]?\s*\)/i.test(attrName.value)) {
        node.removeAttribute(attrName.name);
      }
    }
  });
  return purify;
}

function resolvePurify(): DomPurifyInstance {
  if (overrideDomWindow) {
    if (!cachedNodePurify) {
      cachedNodePurify = configureInstance(createDOMPurify(overrideDomWindow));
    }
    return cachedNodePurify;
  }
  if (typeof window !== 'undefined' && typeof window.document !== 'undefined') {
    if (!cachedBrowserPurify) {
      cachedBrowserPurify = configureInstance(createDOMPurify(window));
    }
    return cachedBrowserPurify;
  }
  if (!cachedNodePurify) {
    cachedNodePurify = configureInstance(createDOMPurify(getNodeWindow()));
  }
  return cachedNodePurify;
}

/**
 * Parser-grade SVG sanitization using DOMPurify (browser native DOM or linkedom in Node SSR/tests).
 * Strips active scripts, event handlers, foreignObject, and external/javascript URIs.
 */
export function sanitizeSvgText(rawSvg: string): string {
  const byteLength = new TextEncoder().encode(rawSvg).byteLength;
  if (!rawSvg.trim() || byteLength > MAX_SVG_BYTES) {
    throw new Error('ASSET_SVG_SIZE_INVALID');
  }

  // Strip XML PI / DOCTYPE (including [...] internal subset) / ENTITY declarations before DOM parsing
  const withoutXmlEntities = rawSvg
    .replace(/<\?xml[^>]*\?>/gi, '')
    .replace(/<!DOCTYPE\b[^[>]*(?:\[[\s\S]*?\])?\s*>/gi, '')
    .replace(/<!ENTITY[\s\S]*?>/gi, '')
    .trim();

  const purify = resolvePurify();
  const sanitized = purify.sanitize(withoutXmlEntities, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: FORBIDDEN_SVG_TAGS,
    ADD_TAGS: ['use'],
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
    RETURN_DOM_FRAGMENT: false,
  });

  const clean = typeof sanitized === 'string'
    ? sanitized
        .replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_m, attrs: string, css: string) => `<style${attrs}>${sanitizeSvgStyleCss(css)}</style>`)
        .trim()
    : '';
  if (!/^<svg(?:\s|>)/i.test(clean) || !/<\/svg>$/i.test(clean)) {
    throw new Error('ASSET_SVG_UNSAFE_OR_EMPTY');
  }
  return clean;
}

export function sanitizeSvgBytes(bytes: Uint8Array): Uint8Array {
  const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const clean = sanitizeSvgText(decoded);
  return new TextEncoder().encode(clean);
}
