const PALETTE = ['#C06A45', '#6F7F63', '#5C7387', '#A9744F', '#8A6D8F', '#B0863F', '#6C7A6B', '#9A5F55'];

export function initials(name?: string | null): string {
  const text = (name ?? '').trim();
  if (!text) return '·';
  if (/^[一-龥]/.test(text)) return text.slice(0, 1);
  return text
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function colorFor(seed?: string | null): string {
  const text = seed ?? '';
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

export function avatarStyle(seed?: string | null): Record<string, string> {
  return { background: colorFor(seed) };
}
