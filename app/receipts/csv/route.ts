import { readSnapshot, takeSnapshot } from "@/lib/store";

export const revalidate = 3600;

export async function GET(): Promise<Response> {
  const hmrc = takeSnapshot("hmrc-receipts", (await readSnapshot("hmrc-receipts")).snapshot);
  const lines = ["year,tax,million_pounds"];
  for (const year of hmrc?.data.annualHistory ?? []) {
    lines.push([year.year, "Total", year.total].join(","));
    for (const tax of year.taxes) lines.push([year.year, csv(tax.name), tax.value].join(","));
  }
  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="hmrc-receipts.csv"',
    },
  });
}

function csv(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
