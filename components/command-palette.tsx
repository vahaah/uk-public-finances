"use client";

import { Command, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList } from "@ui-sdk/react/command";
import { DialogBackdrop, DialogContent, DialogTitle } from "@ui-sdk/react/dialog";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { prefetchCommandIndex } from "@/lib/command-prefetch";
import { matchCommand, type CommandItem as SiteCommand } from "@/lib/command-match";

const GROUPS: { kind: SiteCommand["kind"]; label: string }[] = [
  { kind: "figure", label: "Latest figures" },
  { kind: "page", label: "Pages" },
  { kind: "faq", label: "FAQ" },
  { kind: "glossary", label: "Glossary" },
];

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [items, setItems] = useState<SiteCommand[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void prefetchCommandIndex().then((next) => {
      if (cancelled) return;
      if (next) setItems(next);
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const go = (value: string) => {
    const href = value.slice(value.indexOf("\n") + 1);
    if (!href) return;
    onClose();
    router.push(href);
  };
  return (
    <>
      <DialogBackdrop className="fixed inset-0 bg-black/40 dark:bg-white/10" style={{ position: "fixed", inset: 0 }} />
      <DialogContent
        initialFocus="input"
        finalFocus="#site-search"
        className="w-[min(32rem,calc(100vw-2rem))] border border-neutral-200 bg-white text-neutral-950 shadow-lg dark:border-neutral-800 dark:bg-black dark:text-neutral-50"
        style={{ position: "fixed", top: "12vh", left: "50%", translate: "-50% 0", margin: 0 }}
      >
        <DialogTitle className="sr-only">Search Budget</DialogTitle>
        <Command
          filter={(item, query) => {
            const kind = item.keywords?.[0] as SiteCommand["kind"] | undefined;
            if (!kind) return false;
            return matchCommand({ kind, label: item.label, href: "", hint: item.keywords?.[1] ?? "" }, query);
          }}
          onAction={go}
          loop
        >
          <CommandInput
            aria-label="Search pages, figures, FAQ and glossary"
            placeholder="Search pages, figures, FAQ, glossary"
            className="h-12 w-full border-b-2 border-neutral-300 bg-transparent px-4 text-sm focus:border-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-neutral-950 dark:border-neutral-600 dark:focus:border-white dark:focus-visible:outline-white"
          />
          {items == null ? <p className="px-4 py-3 text-sm">{failed ? "The index did not load." : "Loading…"}</p> : null}
          <CommandList className="max-h-[50vh] overflow-y-auto py-2">
            {GROUPS.map((group) => (
              <CommandGroup key={group.kind}>
                <CommandGroupLabel className="px-4 py-1 text-xs text-neutral-700 dark:text-neutral-300">{group.label}</CommandGroupLabel>
                {(items ?? [])
                  .filter((item) => item.kind === group.kind)
                  .map((item) => (
                    <CommandItem
                      key={`${item.kind}\n${item.href}\n${item.label}`}
                      value={`${item.kind}\n${item.href}`}
                      label={item.label}
                      keywords={[item.kind, item.hint]}
                      onMouseEnter={() => {
                        const path = item.href.split("#")[0];
                        if (path?.startsWith("/")) router.prefetch(path);
                      }}
                      className={(state) =>
                        `flex w-full items-baseline justify-between gap-3 px-4 py-2 text-left text-sm ${state.highlighted ? "bg-neutral-100 dark:bg-neutral-900" : ""}`
                      }
                    >
                      <span className="min-w-0">{item.label}</span>
                      <span className="shrink-0 text-xs text-neutral-700 dark:text-neutral-300">{item.hint}</span>
                    </CommandItem>
                  ))}
              </CommandGroup>
            ))}
          </CommandList>
          {items ? <CommandEmpty className="px-4 py-3 text-sm">No matches.</CommandEmpty> : null}
        </Command>
        <p className="flex gap-4 border-t border-neutral-200 px-4 py-2 text-xs text-neutral-700 dark:border-neutral-800 dark:text-neutral-300">
          <span>Enter to open</span>
          <span>Esc to close</span>
        </p>
      </DialogContent>
    </>
  );
}
