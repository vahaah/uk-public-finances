export type SpendShare = { name: string; billions: number; share: number };

/**
 * Shares of HM Treasury spending on services. Values are the PESA £ billion figures.
 * Tax is not earmarked: these are spending shares, not a split of anyone's tax.
 */
export function spendingShares(items: { name: string; value: number }[], total: number | null): SpendShare[] {
  const denominator = total != null && total > 0 ? total : items.reduce((sum, item) => sum + item.value, 0);
  if (!(denominator > 0)) return [];
  return items
    .filter((item) => item.value > 0)
    .map((item) => ({
      name: item.name.replace(/^\d+\.\s*/, ""),
      billions: item.value,
      share: (item.value / denominator) * 100,
    }))
    .sort((left, right) => right.billions - left.billions);
}

/** Whole pounds of each £100 of spending on services. Largest remainder, so the pounds add to 100. */
export function hundredPounds(shares: SpendShare[]): { name: string; pounds: number }[] {
  const rows = shares.map((share) => {
    const exact = share.share;
    const pounds = Math.floor(exact);
    return { name: share.name, pounds, fraction: exact - pounds };
  });
  let left = 100 - rows.reduce((sum, row) => sum + row.pounds, 0);
  const byFraction = [...rows].sort((leftRow, rightRow) => rightRow.fraction - leftRow.fraction || rightRow.pounds - leftRow.pounds);
  for (const row of byFraction) {
    if (left <= 0) break;
    row.pounds += 1;
    left -= 1;
  }
  return shares.flatMap((share) => {
    const row = rows.find((item) => item.name === share.name);
    return row && row.pounds > 0 ? [{ name: share.name, pounds: row.pounds }] : [];
  });
}
