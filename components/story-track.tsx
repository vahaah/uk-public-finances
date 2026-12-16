"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type Ref } from "react";

export function StoryTrack({
  steps,
  index,
}: {
  steps: { href: string; label: string }[];
  index: number;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLAnchorElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const scroller = scrollerRef.current;
    const current = currentRef.current;
    if (!scroller || !current) return;
    const left = current.offsetLeft - (scroller.clientWidth - current.offsetWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: "auto" });
  }, [index]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const update = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      setEdges({
        left: scroller.scrollLeft > 1,
        right: max - scroller.scrollLeft > 1,
      });
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [steps]);

  return (
    <nav aria-label="The UK story" className="mb-6">
      <ol className="hidden flex-wrap items-center gap-x-2 gap-y-1 text-xs min-[860px]:flex">
        {steps.map((step, i) => (
          <li key={step.href}>
            <StepLink step={step} index={i} current={i === index} />
          </li>
        ))}
      </ol>
      <div className="relative min-[860px]:hidden">
        {edges.left ? <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-white to-transparent dark:from-black" /> : null}
        <div ref={scrollerRef} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ol className="flex w-max snap-x snap-mandatory items-center gap-1 text-xs">
            {steps.map((step, i) => (
              <li key={step.href} className="snap-start">
                <StepLink step={step} index={i} current={i === index} currentRef={i === index ? currentRef : undefined} />
              </li>
            ))}
          </ol>
        </div>
        {edges.right ? <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-white to-transparent dark:from-black" /> : null}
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
