import Link from "next/link";

import type { FaqItem } from "@/lib/content";
import { faqAnchor } from "@/lib/faq-anchor";

/** Visible questions and answers, so the copy is on the page without opening a control. */
export function PageFaq({ items }: { items: FaqItem[] }) {
  return (
    <dl className="max-w-[68ch] divide-y divide-neutral-200 dark:divide-neutral-800">
      {items.map((item) => {
        const id = faqAnchor(item.question);
        return (
          <div key={item.question} id={id} className="scroll-mt-28 py-4">
            <dt className="text-sm font-medium">{item.question}</dt>
            <dd className="mt-2 text-sm leading-6 text-neutral-800 dark:text-neutral-200">{item.answer}</dd>
            {item.links && item.links.length > 0 ? (
              <dd className="mt-2 text-sm">
                {item.links.map((link, index) => (
                  <span key={link.href}>
                    {index > 0 ? " · " : null}
                    {link.href.startsWith("http") ? (
                      <a className="underline decoration-neutral-500 underline-offset-4" href={link.href}>
                        {link.label}
                      </a>
                    ) : (
                      <Link className="underline decoration-neutral-500 underline-offset-4" href={link.href}>
                        {link.label}
                      </Link>
                    )}
                  </span>
                ))}
              </dd>
            ) : null}
          </div>
        );
      })}
    </dl>
  );
}
