/** Re-render a tab: keeps the focused field (and its caret) across a full re-render. */
export function rerender(el, html) {
  const a = document.activeElement;
  const id = a && el.contains(a) ? a.id : null;
  let start = null, end = null;
  try { start = a.selectionStart; end = a.selectionEnd; } catch { /* number/date inputs have no caret */ }
  el.innerHTML = html;
  if (id) {
    const n = document.getElementById(id);
    if (n) {
      n.focus({ preventScroll: true });
      try { if (start != null) n.setSelectionRange(start, end); } catch { /* ignore */ }
    }
  }
}

export const go = (tab) => { location.hash = "#/" + tab; };

/** Run an async action with one shared error slot; returns the error message or "". */
export async function attempt(fn, onError) {
  try { await fn(); return ""; } catch (e) { onError?.(e); return e; }
}
