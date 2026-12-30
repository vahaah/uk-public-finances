import Link from "next/link";
import type { ReactNode } from "react";

import { ChartTools } from "@/components/chart-tools";
import { formatRelease, glueYears } from "@/lib/format";
import type { SourceId } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export { articleJsonLd, AUTHOR_JSON_LD, breadcrumbJsonLd, datasetJsonLd, faqPageJsonLd, websiteJsonLd, type DatasetSource } from "@/lib/jsonld";

export function PageIntro({
  kicker,
  title,
  lede,
}: {
  kicker: string;
  title: string;
  lede: ReactNode;
}) {
  return (
    <header className="mb-8 max-w-3xl">
      <p className="text-xs text-neutral-700 dark:text-neutral-300">{glueYears(kicker)}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{glueYears(title)}</h1>
      <div className="mt-3 text-sm leading-6 text-neutral-800 dark:text-neutral-200">{typeof lede === "string" ? glueYears(lede) : lede}</div>
    </header>
  );
}

export function Breadcrumb({ current, parents = [] }: { current: string; parents?: { href: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-xs text-neutral-700 dark:text-neutral-300">
      <ol className="flex flex-wrap items-center gap-x-1">
        <li>
          <Link href="/" className="underline decoration-neutral-400 underline-offset-4">
            UK public finances
          </Link>
        </li>
        {parents.map((parent) => (
          <li key={parent.href} className="flex items-center gap-x-1">
            <span aria-hidden="true">›</span>
            <Link href={parent.href} className="underline decoration-neutral-400 underline-offset-4">
              {glueYears(parent.label)}
            </Link>
          </li>
        ))}
        <li className="flex items-center gap-x-1">
          <span aria-hidden="true">›</span>
          <span aria-current="page">{glueYears(current)}</span>
        </li>
      </ol>
    </nav>
  );
}

export function Stat({
  label,
  value,
  detail,
  href,
  wide,
  stale,
  delta,
  sparkline,
}: {
  label: string;
  value: string;
  detail: string;
  href?: string;
  wide?: boolean;
  stale?: string | null;
  delta?: string | null;
  sparkline?: ReactNode;
}) {
  const body = (
    <div
      className={`flex h-full flex-col border border-neutral-200 p-6 dark:border-neutral-800 ${wide ? "md:col-span-2 md:row-span-2" : ""} ${stale ? "border-l-2 border-l-amber-700 pl-3" : ""}`}
    >
      <p className="line-clamp-2 text-sm text-neutral-800 dark:text-neutral-200">{glueYears(label)}</p>
      <p className="mt-2 font-sans text-3xl font-semibold tabular-nums tracking-tight">{glueYears(value)}</p>
      {delta ? <p className="mt-2 text-sm tabular-nums text-neutral-900 dark:text-neutral-100">{glueYears(delta)}</p> : null}
      {sparkline}
      <p className="mt-2 text-sm leading-6 text-neutral-800 dark:text-neutral-200">{glueYears(detail)}</p>
      {stale ? <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">Not updated · as of {stale}</p> : null}
    </div>
  );
  if (!href) return body;
  return (
    <Link href={href} className={`block hover:bg-neutral-50 dark:hover:bg-neutral-950 ${wide ? "md:col-span-2" : ""}`}>
      {body}
    </Link>
  );
}

export function SourceNote({
  publisher,
  title,
  url,
  releaseDate,
  licenceUrl,
  extra,
  sourceId,
}: {
  publisher: string;
  title: string;
  url: string;
  releaseDate: string | null;
  licenceUrl: string;
  extra?: string;
  sourceId?: SourceId;
}) {
  return (
    <p className="mt-3 text-xs leading-5 text-neutral-700 dark:text-neutral-300">
      <a className="underline decoration-neutral-500 underline-offset-4" href={url}>
        {publisher}
      </a>
      {" · "}
      {title}
      {releaseDate ? (
        <>
          {" · Published "}
          {formatRelease(releaseDate)}
        </>
      ) : null}
      {" · "}
      <a className="underline decoration-neutral-500 underline-offset-4" href={licenceUrl}>
        Licence terms
      </a>
      {" · "}
      <Link className="underline decoration-neutral-500 underline-offset-4" href={sourceId ? `/data-sources#${sourceId}` : "/data-sources"}>
        Source data
      </Link>
      {" · "}
      <Link className="underline decoration-neutral-500 underline-offset-4" href="/methodology">
        Methodology
      </Link>
      {extra ? ` · ${extra}` : null}
    </p>
  );
}

export function ChartFrame({
  id,
  path,
  title,
  subtitle,
  children,
  source,
  stale,
}: {
  id?: string;
  path?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  source: ReactNode;
  stale?: string | null;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} className={`scroll-mt-28 border border-neutral-200 p-6 dark:border-neutral-800 ${stale ? "border-l-2 border-l-amber-700" : ""}`}>
      <h2 id={headingId} className="text-sm font-medium">{glueYears(title)}</h2>
      {subtitle ? <p className="mt-1 text-sm text-neutral-800 dark:text-neutral-200">{glueYears(subtitle)}</p> : null}
      {stale ? <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">Not updated · as of {stale}</p> : null}
      <div className="mt-3" data-ready="true">
        {children}
      </div>
      {id && path ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ChartTools chartId={id} url={`${SITE_URL}${path}#${id}`} />
        </div>
      ) : null}
      {source}
    </section>
  );
}

/** Small trend line for a number block. Fixed height so it never shifts layout; the label carries the trend in words. */
export function Sparkline({
  values,
  label,
  limit = 24,
  className = "mt-4",
  dot,
  secondary,
}: {
  values: number[];
  label?: string;
  limit?: number;
  className?: string;
  /** Index into `values` (before slicing) of the headline point, drawn as a dot. */
  dot?: number;
  /** A second series on the same x positions (e.g. the previous forecast), drawn dashed in gray. */
  secondary?: (number | null)[];
}) {
  const offset = Math.max(0, values.length - limit);
  const slice = values.slice(-limit).filter((value) => Number.isFinite(value));
  if (slice.length < 2) return <div className={`${className} h-10`} aria-hidden="true" />;
  const second = (secondary ?? []).slice(offset, offset + slice.length);
  const all = [...slice, ...second.filter((value): value is number => value != null && Number.isFinite(value))];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const width = 200;
  const height = 40;
  const x = (index: number) => (index / (slice.length - 1)) * width;
  const y = (value: number) => height - ((value - min) / (max - min || 1)) * (height - 6) - 3;
  const points = slice.map((value, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(" ");
  const secondPoints = second.flatMap((value, index) => (value == null || !Number.isFinite(value) ? [] : [`${x(index).toFixed(1)},${y(value).toFixed(1)}`])).join(" ");
  const zero = min < 0 && max > 0 ? y(0) : null;
  const dotIndex = dot != null ? dot - offset : null;
  const dotValue = dotIndex != null ? slice[dotIndex] : undefined;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={`${className} block h-10 w-full max-w-[220px] overflow-visible text-blue-700 dark:text-blue-300`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {zero != null ? <line x1="0" x2={width} y1={zero} y2={zero} className="stroke-neutral-300 dark:stroke-neutral-700" strokeWidth="1" vectorEffect="non-scaling-stroke" /> : null}
      {secondPoints ? <polyline points={secondPoints} fill="none" className="stroke-neutral-400 dark:stroke-neutral-500" strokeWidth="1.5" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" /> : null}
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {dotIndex != null && dotValue != null ? (
        <line x1={x(dotIndex)} x2={x(dotIndex)} y1={y(dotValue)} y2={y(dotValue)} stroke="currentColor" strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      ) : null}
    </svg>
  );
}

/** Words for a sparkline: start, end and direction over the window. */
export function trendWords(values: number[], format: (value: number) => string, span: string): string {
  if (values.length < 2) return "";
  const first = values[0];
  const last = values[values.length - 1];
  const change = last - first;
  const direction = Math.abs(change) < Math.abs(first) * 0.02 ? "roughly flat" : change > 0 ? "up" : "down";
  return `Trend over ${span}: ${direction}, from ${format(first)} to ${format(last)}.`;
}

export function DataTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  const labelled = glueYears(caption);
  return (
    <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label={labelled}>
      <table className="w-full text-left font-sans text-sm tabular-nums">
        <caption className="sr-only">{labelled}</caption>
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th
                key={column}
                scope="col"
                className={`h-9 border-b border-neutral-200 pr-3 text-xs font-medium text-neutral-900 dark:border-neutral-800 dark:text-neutral-100 ${index === 0 ? "" : "text-right"}`}
              >
                {glueYears(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join("|")} className="h-9 border-b border-neutral-200 hover:bg-neutral-100 dark:border-neutral-800 dark:hover:bg-neutral-900">
              {row.map((cell, index) => {
                const value = typeof cell === "string" ? glueYears(cell) : cell;
                if (index === 0) {
                  return (
                    <th key={`${columns[index]}-${String(cell)}`} scope="row" className="pr-3 text-left font-normal">
                      {value}
                    </th>
                  );
                }
                return (
                  <td key={`${columns[index]}-${String(cell)}`} className="pr-3 text-right">
                    {value}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Reviewed({ updated, reviewed }: { updated: string | null; reviewed: string | null }) {
  if (!updated && !reviewed) return null;
  return (
    <p className="mt-2 text-xs text-neutral-700 dark:text-neutral-300">
      {updated ? (
        <>
          Last updated <time dateTime={updated.slice(0, 10)}>{formatRelease(updated)}</time>.{" "}
        </>
      ) : null}
      {reviewed ? (
        <>
          Last reviewed <time dateTime={reviewed.slice(0, 10)}>{formatRelease(reviewed)}</time>.
        </>
      ) : null}
    </p>
  );
}

export function EmptySource({ name, pending, detail, title }: { name: string; pending?: boolean; detail?: string; title?: string }) {
  return (
    <div className="border border-dashed border-neutral-300 p-6 text-sm text-neutral-800 dark:border-neutral-700 dark:text-neutral-200">
      <p className="font-medium">{title ?? (pending ? `${name} is not available yet` : `${name} is not available`)}</p>
      <p className="mt-2">
        {detail ?? "Nothing is shown in place of a missing figure."}{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/data-health">
          See Data health.
        </Link>
      </p>
    </div>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}
