"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, type Ref } from "react";

const FADE = 48;

export function StoryTrack({
  steps,
  index,
}: {
  steps: { href: string; label: string }[];
  index: number;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const currentRef = useRef<HTMLAnchorElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const list = listRef.current;
    if (!scroller) return;
    const place = () => {
      const current = currentRef.current;
      const view = scroller.clientWidth;
      const max = Math.max(0, scroller.scrollWidth - view);
      if (current && view > 0) {
        const start = current.offsetLeft;
        const end = start + current.offsetWidth;
        let left = scroller.scrollLeft;
        if (end > left + view - FADE) left = end - view + FADE + 8;
        if (start < left + (left > 0 ? FADE : 0)) left = Math.max(0, start - (start > 0 ? FADE : 0));
        left = Math.min(max, Math.max(0, left));
        if (Math.abs(left - scroller.scrollLeft) > 1) scroller.scrollLeft = left;
      }
      const next = {
        left: scroller.scrollLeft > 1,
        right: max - scroller.scrollLeft > 1,
      };
      setEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
    };
    place();
    scroller.addEventListener("scroll", place, { passive: true });
    const observer = new ResizeObserver(place);
    observer.observe(scroller);
    if (list) observer.observe(list);
    return () => {
      scroller.removeEventListener("scroll", place);
      observer.disconnect();
    };
  }, [index, steps]);

  const mask =
    edges.left && edges.right
      ? "linear-gradient(to right, transparent, #000 3rem, #000 calc(100% - 3rem), transparent)"
      : edges.right
        ? "linear-gradient(to right, #000 calc(100% - 3rem), transparent)"
        : edges.left
          ? "linear-gradient(to right, transparent, #000 3rem)"
          : undefined;

  return (
    <nav aria-label="The UK story" className="mb-6">
      <ol className="hidden flex-wrap items-center gap-x-2 gap-y-1 text-xs min-[860px]:flex">
        {steps.map((step, i) => (
          <li key={step.href}>
            <StepLink step={step} index={i} current={i === index} />
          </li>
        ))}
      </ol>
      <div className="relative min-w-0 min-[860px]:hidden">
        <div
          ref={scrollerRef}
          data-edge={edges.right ? "right" : edges.left ? "left" : undefined}
          className="w-full max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ scrollPaddingInline: FADE, maskImage: mask, WebkitMaskImage: mask }}
        >
          <ol ref={listRef} className="flex w-max snap-x snap-mandatory items-center gap-1 pr-10 text-xs">
            {steps.map((step, i) => (
              <li key={step.href} className="snap-start">
                <StepLink step={step} index={i} current={i === index} currentRef={i === index ? currentRef : undefined} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </nav>
  );
}

function StepLink({
  step,
  index,
  current,
  currentRef,
}: {
  step: { href: string; label: string };
  index: number;
  current: boolean;
  currentRef?: Ref<HTMLAnchorElement>;
}) {
  return (
    <Link
      ref={currentRef}
      href={step.href}
      aria-current={current ? "step" : undefined}
      className={`inline-flex h-8 items-center whitespace-nowrap rounded-md px-2 ${current ? "bg-neutral-100 font-medium text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50" : "text-neutral-700 dark:text-neutral-300"}`}
    >
      <span className="mr-1 tabular-nums text-neutral-500">{index + 1}</span>
      {step.label}
    </Link>
  );
}
