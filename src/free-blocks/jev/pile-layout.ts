// Copyright (c) aisdkagents.com. Used under the MIT license in LICENSE.txt.
export type LayoutPoint = {
  left: number;
  rotate: number;
  scale: number;
  top: number;
};

const HASH_MODULO = 100_003;

function hashString(value: string): number {
  let hash = 0;
  for (const char of value) {
    hash = (hash * 33 + (char.codePointAt(0) ?? 0)) % HASH_MODULO;
  }
  return hash;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function pileSlot(
  id: string,
  index: number,
  count: number
): LayoutPoint {
  const hash = hashString(id);
  const span = count <= 1 ? 0.5 : index / (count - 1);
  const jitter = ((hash % 11) - 5) * 0.7;
  const left = clamp(6 + span * 88 + jitter, 2, 98);
  // Keep centers in the lower band with room for text-5xl glyphs + spring overshoot.
  const top = clamp(66 + (hash % 20), 66, 86);
  const rotate = (hash % 27) - 13;
  const scale = 0.82 + (hash % 5) * 0.04;

  return { left, rotate, scale, top };
}

export function rowPoint(index: number, count: number): LayoutPoint {
  const top = 30;
  const rotate = 0;
  const scale = 1.15;

  if (count <= 1) {
    return { left: 50, rotate, scale, top };
  }

  const span = Math.min(76, 11 * count);
  const start = 50 - span / 2;
  const left = start + (span * index) / (count - 1);

  return { left, rotate, scale, top };
}
