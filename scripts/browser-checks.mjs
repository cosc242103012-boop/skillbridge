// Functions that run INSIDE the page (they are serialised and executed in the browser by Playwright), so they must be self-contained.
// They are kept in their own file so they can be tested in a real browser against crafted pages.

/** Layout and content health of the page that is currently shown. */
export function inspectPage() {
  const de = document.documentElement, body = document.body, vw = window.innerWidth;
  const overflow = Math.max(de.scrollWidth, body.scrollWidth) - vw;
  let offender = null;
  if (overflow > 1) {
    for (const el of body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (r.width > 0 && r.right > vw + 1 && cs.position !== 'fixed' && cs.visibility !== 'hidden' && cs.display !== 'none') {
        // an element inside a horizontally scrolling box is fine
        let p = el.parentElement, scrolls = false; while (p && p !== body) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') { scrolls = true; break; } p = p.parentElement; }
        if (!scrolls) { offender = `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : ''}`; break; }
      }
    }
  }
  const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && (i.currentSrc || i.src)).map((i) => (i.currentSrc || i.src).slice(0, 120));
  const unnamedImages = [...document.images].filter((i) => !i.hasAttribute('alt')).length;
  const root = document.querySelector('main') || body;
  const text = root.innerText.trim();
  const headings = document.querySelectorAll('h1,h2,h3').length;
  const unlabelled = [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select')].filter((el) => {
    if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.closest('label')) return false;
    return !(el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
  }).length;
  const unnamedButtons = [...document.querySelectorAll('button, a[href]')].filter((el) => !(el.innerText || '').trim() && !el.getAttribute('aria-label') && !el.getAttribute('title') && !el.querySelector('img[alt]:not([alt=""])') && !el.getAttribute('aria-labelledby')).length;
  const crashed = !!document.querySelector('[data-error-boundary]');
  return { crashed, overflow: Math.max(0, Math.round(overflow)), offender, broken, unnamedImages, headings, textLength: text.length, unlabelledInputs: unlabelled, unnamedControls: unnamedButtons, sample: text.slice(0, 80).replace(/\s+/g, ' ') };
}

/** True when a visible element contains the text (case-insensitive). */
export function visibleText(needle) {
  const n = String(needle).toLowerCase();
  return [...document.querySelectorAll('body *')].some((el) => el.children.length === 0 && el.offsetParent !== null && (el.textContent || '').toLowerCase().includes(n));
}
