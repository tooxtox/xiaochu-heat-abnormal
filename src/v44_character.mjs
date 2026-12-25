// Shot 28 (01:30.317 - 01:37.517, Memory Atrium wide opening) stays character-free,
// then transitions cleanly into the complete hand close-up at Shot 29 (01:37.517).
const MEMORY_EMPTY_START = 90.317;
const MEMORY_EMPTY_END = 97.517;

export function showsCharacter(_data, time) {
  const t = time + 1e-6;
  if (t >= MEMORY_EMPTY_START && t < MEMORY_EMPTY_END) return false;
  // Keep Xiaochu visible across the rest of both halves (Seg 34 SHUTDOWN omits her in film.mjs).
  return true;
}
