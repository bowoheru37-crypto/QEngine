const SANDBOX_SHIM_SCRIPT = `<script>
(function () {
  function installMemoryStorage(prop) {
    try {
      var s = window[prop];
      var k = '__qe_test__';
      s.setItem(k, '1');
      s.removeItem(k);
    } catch (_) {
      var store = Object.create(null);
      var api = {
        getItem: function (key) {
          key = String(key);
          return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
        },
        setItem: function (key, val) {
          store[String(key)] = String(val);
        },
        removeItem: function (key) {
          delete store[String(key)];
        },
        clear: function () {
          store = Object.create(null);
        },
        key: function (idx) {
          var keys = Object.keys(store);
          return idx >= 0 && idx < keys.length ? keys[idx] : null;
        },
        get length() {
          return Object.keys(store).length;
        }
      };
      try {
        Object.defineProperty(window, prop, { configurable: true, get: function () { return api; } });
      } catch (__) {}
    }
  }
  installMemoryStorage('localStorage');
  installMemoryStorage('sessionStorage');

  window.addEventListener('error', function (ev) {
    try {
      window.parent.postMessage({
        type: 'qengine-runtime-error',
        message: ev && ev.message ? String(ev.message) : 'Runtime error'
      }, '*');
    } catch (_) {}
  });
})();
</script>`;

export function preparePlayableHtml(rawHtml: string): string {
  const html = (rawHtml || '').trim();
  if (!html) return html;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}\n${SANDBOX_SHIM_SCRIPT}`);
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (match) => `${match}\n<head>${SANDBOX_SHIM_SCRIPT}</head>`);
  }
  return `${SANDBOX_SHIM_SCRIPT}\n${html}`;
}
