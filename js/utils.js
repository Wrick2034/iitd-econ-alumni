export const clean = value => String(value ?? '').trim();

// Phones/tablets: open LinkedIn in the same tab so the OS can hand the URL to the app.
export const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

export const byText = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' });
export const byBatch = (a, b) => clean(a).localeCompare(clean(b), undefined, { numeric: true });

export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

export function getSafeURL(rawURL) {
  let trimmed = String(rawURL || '').trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = 'https://' + trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
}

export function getInitials(name) {
  return clean(name || 'Alumnus').split(/\s+/).filter(Boolean).slice(0, 2)
    .map(part => part[0]).join('').toUpperCase();
}

export function debounce(fn, delay = 150) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function setStatus(node, message = '', type = '') {
  node.className = `modal-status ${type}`.trim();
  node.textContent = message;
}
