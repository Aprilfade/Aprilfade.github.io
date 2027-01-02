// Keep story order in the archive's shared catalog. An act's region or
// chapter title alone cannot identify its volume (interludes, return trips).
function present(value) {
  return typeof value === 'string' && Boolean(value.trim());
}

export function mapChapters({ chapters }, { volumes, acts, pending }) {
  if (!Array.isArray(chapters) || !chapters.length || !Array.isArray(volumes) ||
      chapters.length !== volumes.length || !Array.isArray(acts)) throw new Error('主线目录不完整');
  const seen = new Set();
  let volume = 0;
  for (const entry of acts) {
    if (!entry || !Number.isInteger(entry.volume) || entry.volume < 1 || entry.volume > volumes.length ||
        entry.volume < volume || !/^\d+$/.test(entry.id) || seen.has(entry.id) ||
        ![entry.chapter, entry.act, entry.region, entry.title, entry.version].every(present)) {
      throw new Error('主线词条缺失、重复或顺序有误');
    }
    seen.add(entry.id);
    volume = entry.volume;
  }
  return volumes.map(({ name, number }, i) => {
    const detail = chapters.find(c => c.chapter === name);
    const entries = acts.filter(a => a.volume === number);
    if (number !== i + 1 || !entries.length || !detail ||
        ![detail.id, detail.name, detail.english, detail.intro, detail.motif].every(present)) {
      throw new Error('缺少微缩场景或对应词条');
    }
    return { ...detail, acts: entries, pending: pending?.chapter === name ? pending : undefined };
  });
}
