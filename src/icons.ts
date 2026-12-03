const icons: Record<string, string> = {
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9.1a2.8 2.8 0 0 1 5.5.6c0 1.8-2.7 2.1-2.7 3.7m0 2.9v.1"/>',
  book: '<path d="M12 5.5a7 7 0 0 0-9-1v14a7 7 0 0 1 9 1 7 7 0 0 1 9-1v-14a7 7 0 0 0-9 1Zm0 0v14"/>',
  checklist: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1m-6 6 1.5 1.5L14 8m-5 8h6"/>',
  tag: '<path d="M20.5 12.2 12 20.5a1.6 1.6 0 0 1-2.2 0L3 13.7V4h9.7l7.8 6a1.6 1.6 0 0 1 0 2.2Z"/><circle cx="8" cy="8" r="1"/>',
  left: '<path d="M9 7 4.5 12 9 17m-4.5-5h14"/>',
  right: '<path d="m15 7 4.5 5-4.5 5m4.5-5h-14"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2 6.4M4 5v6h6"/>',
  pointer: '<path d="m5 3 14 9-7 1-3 6L5 3Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};

export function icon(name: string): string {
  return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}
