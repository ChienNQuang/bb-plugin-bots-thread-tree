/** Use a short prefix of the actual bb ID. Extend just the codes that collide. */
export function threadCodes(threads: readonly { id: string; isHidden: boolean }[]): Map<string, string> {
  const ids = [...new Set(threads.filter(t => !t.isHidden).map(t => t.id))].sort();
  const codes = new Map<string, string>();
  for (const [index, id] of ids.entries()) {
    const start = id.startsWith("thr_") ? 4 : 0;
    let end = start + 4;
    // In sorted order, every shared prefix is also shared by an adjacent ID.
    while (end < id.length && (ids[index - 1]?.startsWith(id.slice(0, end)) || ids[index + 1]?.startsWith(id.slice(0, end)))) end++;
    codes.set(id, id.slice(start, end).toUpperCase());
  }
  return codes;
}

// Simple silhouettes that remain distinct in the 16px tree gutter. Inner contours
// are cut out with evenodd so the sidebar background shows through.
export const symbols = [
  "M12 2 21 5v6c0 5-4 9-9 11-5-2-9-6-9-11V5z M6 12l5 5 7-8-2-1.6-5.2 6-3-3z", // shield
  "M5 8h14l3 13H2z M8 8V6a4 4 0 1 1 8 0v2h-2V6a2 2 0 1 0-4 0v2z", // bag
  "M3 3h18v18H3z M6 6h3v11H6z M11 6h3v7h-3z M16 6h2v4h-2z", // board
  "M12 1 15 8 23 9 17 14.5 19 22 12 18 5 22 7 14.5 1 9 9 8z", // star
  "M3 11 12 2 21 11v10h-6v-7H9v7H3z", // house
  "M2 6h8l2 3h10v12H2z M2 4h9l2 3h9V5h-8l-2-3H2z", // folder
  "M8 2h8v3h-1v5l7 11H2l7-11V5H8z M11 5v6l-2 3h6l-2-3V5z", // flask
  "M3 6h18v14H3z M6 9v8h12V9z M8 1h8v3H8z", // window
  "M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0 M9 7l8 5-8 5z", // play
  "M3 7h4l2-3h6l2 3h4v13H3z M8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0", // camera
  "M12 22 3 13C-3 5 7 0 12 7c5-7 15-2 9 6z", // heart
  "M12 3a10 10 0 1 0 9 14A11 11 0 0 1 12 3z", // moon
  "M14 1 3 14h8l-1 9 11-14h-8z", // bolt
  "M2 3h20v14H10l-6 5v-5H2z M6 8h12V6H6z M6 13h8v-2H6z", // chat
  "M21 2C20 11 21 21 8 20l-4 3-2-2 5-5 9-9-12 8C1 5 12 4 21 2z", // leaf
  "M11 15a7 7 0 1 1 4-4l-1 1 8 8-2 2-3-3-2 2-3-3 2-2-2-2z M5 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0", // key
  "M1 21 9 4l5 10 3-6 6 13z M9 9l-3 6 3-2 3 2z", // mountain
  "M2 3h20v5H2z M4 10h16v11H4z M9 12h6v2H9z", // archive
  "M12 2 22 7 12 12 2 7z M2 9l9 5v8l-9-5z M22 9l-9 5v8l9-5z", // cube
  "M5 19a5 5 0 0 1 0-10 7 7 0 0 1 14 1 4.5 4.5 0 1 1 0 9z", // cloud
  "M9 4l11-2v14a4 4 0 1 1-3-4V7l-6 1v10a4 4 0 1 1-3-4V4z", // music
  "M3 5l5 5 4-8 4 8 5-5-2 14H5z", // crown
  "M12 5C7-1 0 5 5 12c-6 5 0 12 7 7 5 6 12 0 7-7 6-5 0-12-7-7z M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0", // clover
  "M6 3h12v5h4v12h-8v-5h-4v5H2V8h4z M8 5v3h8V5z", // case
] as const;

type IconThread = { id: string; createdAt: number; projectId: string; parentThreadId: string | null; isHidden: boolean };

/** Assign before filtering, including live threads whose status temporarily covers their icon. */
export function threadSymbols(threads: readonly IconThread[], saved: readonly string[] = []): Map<string, string> {
  const preferred = new Map<string, number>();
  for (const entry of saved) {
    const [id, raw] = entry.split(":");
    const slot = Number(raw);
    if (id && raw && Number.isInteger(slot) && slot >= 0 && slot < symbols.length) preferred.set(id, slot);
  }
  const result = new Map<string, string>();
  const groups = new Map<string, Set<number>>();
  const taken = new Set<number>();
  const visible = threads.filter(t => !t.isHidden).sort((a, b) =>
    Number(preferred.has(b.id)) - Number(preferred.has(a.id)) || a.createdAt - b.createdAt || a.id.localeCompare(b.id),
  );
  for (const thread of visible) {
    if (result.has(thread.id)) continue;
    const group = thread.parentThreadId ?? thread.projectId;
    const used = groups.get(group) ?? new Set<number>();
    if (used.size === symbols.length) used.clear();
    let hash = 0;
    for (const ch of thread.id) hash = Math.imul(hash, 31) ^ ch.charCodeAt(0);
    let slot = preferred.get(thread.id) ?? ((hash >>> 0) % symbols.length);
    // Prefer a new shape across the sidebar, then avoid repeats among siblings.
    const unavailable = taken.size < symbols.length ? taken : used;
    while (unavailable.has(slot)) slot = (slot + 1) % symbols.length;
    taken.add(slot);
    used.add(slot);
    groups.set(group, used);
    result.set(thread.id, symbols[slot]!);
  }
  return result;
}

/** Keep only compact slot numbers in local storage, never titles or machine names. */
export function saveSymbolSlots(assigned: ReadonlyMap<string, string>): string[] {
  return Array.from(assigned, ([id, path]) => id + ":" + (symbols as readonly string[]).indexOf(path));
}
