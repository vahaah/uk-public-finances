import { hundredPounds, spendingShares } from "@/lib/spending-shares";
import { readSnapshot, takeSnapshot } from "@/lib/store";

export const revalidate = 3600;

export async function GET(): Promise<Response> {
  const pesa = takeSnapshot("pesa", (await readSnapshot("pesa")).snapshot);
  const functions = pesa?.data.functions;
  const lines = ["year,function,billion_pounds,share_percent,pounds_per_100"];
  if (functions) {
    const shares = spendingShares(functions.items, null);
    const pounds = new Map(hundredPounds(shares).map((row) => [row.name, row.pounds]));
    for (const share of shares) {
      lines.push([functions.year, csv(share.name), share.billions, Number(share.share.toFixed(2)), pounds.get(share.name) ?? ""].join(","));
    }
  }
  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="uk-spending-on-services.csv"',
    },
  });
}

function csv(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
