const ICONS = {
  book: '<path d="M12 6.500C9.500 4.500 6.500 4 3 4.300V18.300C6.500 18 9.500 18.500 12 20.500C14.500 18.500 17.500 18 21 18.300V4.300C17.500 4 14.500 4.500 12 6.500Z" fill="currentColor"/><path d="M12 7.500V19" stroke="#fff" stroke-width="1.800" stroke-linecap="round" opacity=".85"/>',
  sound:
    '<path d="M4 9.500V14.500H7.500L12 18.500V5.500L7.500 9.500Z" fill="currentColor"/><path d="M15.500 9A4.300 4.300 0 0 1 15.500 15M18 6.500A8 8 0 0 1 18 17.500" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  muted:
    '<path d="M4 9.500V14.500H7.500L12 18.500V5.500L7.500 9.500Z" fill="currentColor"/><path d="M16 9.500L21 14.500M21 9.500L16 14.500" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  close:
    '<path d="M5 5L19 19M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  check:
    '<path d="M4.500 12.500L10 18L19.500 6.500" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
} as const;

export const icon = (name: keyof typeof ICONS): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
