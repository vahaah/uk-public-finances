import Link from "next/link";

import { CiteShare } from "@/components/cite-share";
import { Breadcrumb, JsonLd, PageIntro, Reviewed, articleJsonLd, breadcrumbJsonLd } from "@/components/blocks";
import { formatDateLong, formatGbpFromMillions, formatMonthLong } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SITE_URL, SOURCES } from "@/lib/site";

export async function generateMetadata() {
  const ons = takeSnapshot("ons-psf", (await readSnapshot("ons-psf")).snapshot);
  const month = ons?.data.series.j5ii?.latest?.period;
  const title = month ? `Public finances, ${formatMonthLong(month)}` : "Public sector finances";
  const description = month ? `What the ONS public sector finances release shows for ${formatMonthLong(month)}: borrowing, receipts, spending and debt.` : "The latest ONS public sector finances release.";
  return pageMeta({
    title,
    description,
    path: "/public-sector-finances",
    og: ons?.releaseDate ? { kicker: "ONS", title, alt: description, version: ons.releaseDate.slice(0, 16) } : undefined,
  });
}

export default async function PublicSectorFinancesPage() {
  const loaded = await readSnapshot("ons-psf");
  const ons = takeSnapshot("ons-psf", loaded.snapshot);
  const meta = SOURCES["ons-psf"];
  const month = ons?.data.series.j5ii?.latest?.period ?? null;
  const borrowing = ons?.data.bulletinSign.borrowingLatest ?? null;
  const receipts = ons?.data.series.jw2o?.latest?.value ?? null;
  const spending = ons?.data.series.kx5q?.latest?.value ?? null;
  const debt = ons?.data.series.kse6?.latest?.value ?? null;
  const interest = ons?.data.series.nmfx?.latest?.value ?? null;
  const label = month ? formatMonthLong(month) : null;
  const sentence =
    label && borrowing != null && receipts != null && spending != null
      ? `In ${label} the public sector received ${formatGbpFromMillions(receipts)}, spent ${formatGbpFromMillions(spending)} and borrowed ${formatGbpFromMillions(borrowing)}.`
      : null;
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(label ? `Public finances, ${label}` : "Public finances", "/public-sector-finances")} />
      {sentence && ons?.releaseDate && label ? (
        <JsonLd
          data={articleJsonLd({
            path: "/public-sector-finances",
            headline: `Public sector finances, ${label}`,
            description: sentence,
            datePublished: ons.releaseDate,
            dateModified: ons.releaseDate,
          })}
        />
      ) : null}
      <Breadcrumb current="Public sector finances" />
      <PageIntro
        kicker="Office for National Statistics"
        title={label ? `Public sector finances, ${label}` : "Public sector finances"}
        lede={
          <>
            <p>
              {sentence ?? "The latest ONS public sector finances release is not loaded."}
              {debt != null && label ? ` Public sector net debt was ${formatGbpFromMillions(debt)} at the end of ${label}.` : ""}
              {interest != null ? ` Central government debt interest was ${formatGbpFromMillions(interest)}.` : ""}
            </p>
            <Reviewed updated={ons?.releaseDate ?? null} reviewed={ons?.retrievedAt ?? null} />
          </>
        }
      />
      {sentence && ons ? (
        <CiteShare
          sentence={sentence}
          citation={`${sentence} Source: ${meta.publisher}, public sector finances, published ${formatDateLong(ons.releaseDate)}. Via budget.vahaah.com/public-sector-finances.`}
          url={`${SITE_URL}/public-sector-finances`}
        />
      ) : null}
      <p className="mt-4 max-w-[68ch] text-sm leading-6">
        The monthly series are on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/borrowing">
          borrowing
        </Link>
        ,{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/debt">
          debt
        </Link>{" "}
        and{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/debt/interest">
          debt interest
        </Link>
        . {ons?.nextRelease ? `The next release named in the file is ${ons.nextRelease}.` : "The file does not name a next release."} The figures above are from the publication of {formatDateLong(ons?.releaseDate ?? null)}.
      </p>
    </>
  );
}
