const parse = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

/**
 * Yedekteki ses bilgisine bu cihazdaki hoca retlerini ekler: eski bir yedek,
 * hocanın sonradan yanlış bulduğu satırı yeniden açmamalı. Ret yoksa metin
 * olduğu gibi döner. Saf işlev; `current` ve `backup` ham kayıtlardır.
 */
export function keepRefusals(current, backup) {
  const [mine, theirs] = [parse(current), parse(backup)];
  const refusals = Object.entries(mine?.refused ?? {}).filter(([, list]) => Array.isArray(list) && list.length);
  if (!refusals.length || !theirs?.rows) return backup;
  const rows = { ...theirs.rows };
  const refused = { ...theirs.refused };
  for (const [row, list] of refusals) {
    refused[row] = [...new Set([...(refused[row] ?? []), ...list])];
    if (list.includes(rows[row]?.file)) delete rows[row];
  }
  return JSON.stringify({ ...theirs, rows, refused });
}
