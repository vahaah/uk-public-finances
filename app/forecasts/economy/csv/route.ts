import { readSnapshot, takeSnapshot } from "@/lib/store";

export const revalidate = 3600;

function cell(value: string | number | null): string {
  if (value == null) return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function GET(): Promise<Response> {
  const obr = takeSnapshot("budgets-obr", (await readSnapshot("budgets-obr")).snapshot);
  const central = obr?.data.efo?.data?.central ?? null;
  const lines = ["series,period,value,previous,unit,vintage"];
  if (central) {
    for (const point of central.gdp) lines.push(["real_gdp_growth", point.period, point.value, "", "percent", cell(central.currentLabel)].join(","));
    for (const point of central.cpi) lines.push(["cpi_inflation", point.period, point.value, "", "percent", cell(central.currentLabel)].join(","));
    for (const point of central.unemployment) lines.push(["lfs_unemployment_rate", point.period, point.value, "", "percent", cell(central.currentLabel)].join(","));
    for (const point of central.borrowing) lines.push(["public_sector_net_borrowing", point.period, point.value, "", "gbp_billion", cell(central.currentLabel)].join(","));
    for (const point of central.bankRate) lines.push(["bank_rate", point.period, point.current ?? "", point.previous ?? "", "percent", cell(central.currentLabel)].join(","));
  }
  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="obr-economy-forecast.csv"',
    },
  });
}
