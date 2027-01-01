const parse = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

/**
 * Yedekteki ses bilgisine bu cihazdaki hoca retlerini ekler: eski bir yedek,
 * hocanın sonradan yanlış bulduğu kesimi yeniden açmamalı. Hoca o dosyanın
 * düzeltilmiş kesimini onayladıysa bu cihazdaki onay kalır. Ret yoksa metin
 * olduğu gibi döner. Saf işlev; `current` ve `backup` ham kayıtlardır.
 */
export function keepRefusals(current, backup) {
  const [mine, theirs] = [parse(current), parse(backup)];
  const refusals = Object.entries(mine?.refused ?? {}).filter(([, list]) => Array.isArray(list) && list.length);
  if (!refusals.length || !theirs?.rows) return backup;
  const rows = { ...theirs.rows };
  const refused = { ...theirs.refused };
  const files = { ...theirs.files };
  for (const [row, list] of refusals) {
    const added = list.filter((x) => !(refused[row] ?? []).some((y) => JSON.stringify(x) === JSON.stringify(y)));
    refused[row] = [...(refused[row] ?? []), ...added];
    if (!list.some((x) => x.file === rows[row]?.file)) continue;
    const now = mine.rows?.[row];
    if (now?.by === "hoca" && now.file === rows[row].file) {
      rows[row] = now;
      if (mine.files?.[now.file]) files[now.file] = mine.files[now.file];
    } else delete rows[row];
  }
  return JSON.stringify({ ...theirs, rows, refused, files });
}
