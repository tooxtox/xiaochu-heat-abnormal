// 主体保护：让故障块（V22 拍点崩坏、glitch.mjs 的数据块与负片）不落在人物脸上。
//
// 为什么需要：故障块的位置只由种子决定，人物站位一变，彩虹块和灰块就会正好盖住眼睛。
// 这里不改种子、不改数量，只在落点与面部矩形相交时把这一块挪到最近的空位；
// 挪不开就整块不画。纯几何：只依赖当前帧的矩形，不读前一帧、不用 Math.random。

export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// rect / protect / bounds 都是 {x, y, w, h}（设备像素）。返回挪动后的矩形，或 null。
export function avoidProtect(rect, protect, bounds) {
  if (!protect || !protect.length) return rect;
  if (!protect.some(p => overlaps(rect, p))) return rect;
  const inBounds = r => r.x >= 0 && r.y >= 0 && r.x + r.w <= bounds.w && r.y + r.h <= bounds.h;
  const clear = r => !protect.some(p => overlaps(r, p));
  const gap = 3;
  const options = [];
  for (const p of protect) {
    options.push(
      { ...rect, y: p.y - rect.h - gap },
      { ...rect, y: p.y + p.h + gap },
      { ...rect, x: p.x - rect.w - gap },
      { ...rect, x: p.x + p.w + gap },
    );
  }
  const best = options.filter(r => inBounds(r) && clear(r))
    .sort((a, b) => Math.hypot(a.x - rect.x, a.y - rect.y) - Math.hypot(b.x - rect.x, b.y - rect.y))[0];
  return best || null;
}
