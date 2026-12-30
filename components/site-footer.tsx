import Link from "next/link";

import { LogoMark } from "@/components/logo";
import { latestBudgetNav } from "@/lib/nav-event";
import { FEEDBACK_LABEL, FEEDBACK_URL } from "@/lib/site";
import { siteNav } from "@/lib/site-nav";

export async function SiteFooter() {
  const featured = await latestBudgetNav();
  const groups = siteNav(featured);
  return (
    <footer className="mt-16 border-t border-neutral-200 dark:border-neutral-800">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 pt-8 sm:grid-cols-3 lg:grid-cols-5">
        {groups.map((group) => (
          <nav key={group.id} aria-labelledby={`footer-${group.id}`} className="min-w-0">
            <p id={`footer-${group.id}`} className="text-sm font-medium">
              {group.label}
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {group.links.map((link) => (
                <li key={link.href} className={link.dividerBefore ? "mt-1 border-t border-neutral-200 pt-2 dark:border-neutral-800" : undefined}>
                  <Link href={link.href} className="text-sm underline decoration-neutral-400 underline-offset-4">
                    {link.label}
                    {link.badge ? <span className="text-neutral-600 dark:text-neutral-400"> {link.badge}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-2 px-4 py-6 text-[13px] text-neutral-900 md:flex-row md:flex-wrap md:gap-x-4 dark:text-neutral-100">
        <a href={FEEDBACK_URL} className="underline decoration-neutral-400 underline-offset-4">
          {FEEDBACK_LABEL}
        </a>
        <a href="/llms.txt" className="underline decoration-neutral-400 underline-offset-4">
          llms.txt
        </a>
        <a href="/llms-full.txt" className="underline decoration-neutral-400 underline-offset-4">
          llms-full.txt
        </a>
        <span className="inline-flex items-center gap-1.5">
          <LogoMark className="size-4" />
          UK public finances from official statistics
        </span>
        <span>
          Made by{" "}
          <a href="https://vahaah.com" rel="author" className="underline decoration-neutral-400 underline-offset-4">
            Alex Vakhitov
          </a>
        </span>
      </div>
    </footer>
  );
}
