/** A pink square with the person's initial, as an image URL — for cards that need a picture when there's no avatar. */
export function initialImage(name: string): string {
  const letter = (name.trim().charAt(0) || '?').toUpperCase().replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><rect width="400" height="500" fill="#ec4899"/><text x="200" y="320" text-anchor="middle" font-family="Arial, sans-serif" font-size="220" font-weight="800" fill="#ffffff">${letter}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
