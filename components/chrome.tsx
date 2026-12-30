"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dialog, DialogBackdrop, DialogContent, DialogTitle, DialogTrigger } from "@ui-sdk/react/dialog";
import { useShortcut, useShortcutHint } from "@ui-sdk/react/shortcuts";
import { Toggle } from "@ui-sdk/react/toggle";

import { LogoMark } from "@/components/logo";
import { MenuLinks, PrimaryNav } from "@/components/site-nav";
import { prefetchCommandIndex } from "@/lib/command-prefetch";
import { SITE_NAME } from "@/lib/site";
import type { NavLink } from "@/lib/site-nav";

const CommandPalette = dynamic(() => import("@/components/command-palette").then((mod) => mod.CommandPalette), { ssr: false });

export function ThemeScript() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html:
          'try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}',
      }}
    />
  );
}

export function Header({ featured }: { featured: NavLink | null }) {
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);
  const [route, setRoute] = useState(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuMounted, setMenuMounted] = useState(false);
  const [palette, setPalette] = useState(false);
  const [paletteMounted, setPaletteMounted] = useState(false);
  const [section, setSection] = useState<string | null>(null);
  if (pathname !== route) {
    setRoute(pathname);
    setMenuOpen(false);
    setMenuMounted(false);
    setPalette(false);
    setPaletteMounted(false);
    setSection(null);
  }
  const searchKeys = useShortcutHint("mod+k");
  useShortcut("mod+k", (event) => {
    event.preventDefault();
    setMenuOpen(false);
    setSection(null);
    setPalette((open) => !open);
    setPaletteMounted(true);
  });
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const write = () => {
      document.documentElement.style.setProperty("--site-header-height", `${header.getBoundingClientRect().height}px`);
    };
    write();
    const observer = new ResizeObserver(write);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setMenuOpen(false);
      setMenuMounted(false);
      setPalette(false);
      setPaletteMounted(false);
      setSection(null);
    };
    const desktop = window.matchMedia("(min-width: 860px)");
    const onViewport = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    window.addEventListener("pageshow", onPageShow);
    desktop.addEventListener("change", onViewport);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      desktop.removeEventListener("change", onViewport);
    };
  }, []);
  useEffect(() => {
    const warm = () => {
      void prefetchCommandIndex();
    };
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(warm);
      return () => cancelIdleCallback(id);
    }
    const id = window.setTimeout(warm, 400);
    return () => window.clearTimeout(id);
  }, []);
  const warmSearch = () => {
    void prefetchCommandIndex();
  };
  const shortcutText = searchKeys.text.replace(/[\u2066\u2069]/g, "").replaceAll("+", " ");
  useEffect(() => {
    document.documentElement.classList.toggle("scroll-lock", menuOpen || palette);
    return () => document.documentElement.classList.remove("scroll-lock");
  }, [menuOpen, palette]);
  return (
    <header ref={headerRef} className="sticky top-0 z-20 border-b border-neutral-200 bg-white/90 backdrop-blur dark:border-neutral-800 dark:bg-black/90">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-4 focus:z-30 focus:inline-flex focus:h-11 focus:items-center focus:rounded-md focus:border focus:border-neutral-300 focus:bg-white focus:px-3 focus:text-sm focus:text-neutral-950 dark:focus:border-neutral-700 dark:focus:bg-black dark:focus:text-white"
      >
        Skip to content
      </a>
      <div className="mx-auto flex min-h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="inline-flex h-11 shrink-0 items-center gap-1.5 text-sm font-semibold tracking-tight">
          <LogoMark className="size-5" />
          {SITE_NAME}
        </Link>
        <PrimaryNav featured={featured} pathname={pathname} section={section} onSectionChange={setSection} />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Dialog
            open={palette}
            onOpenChange={(next) => {
              setPalette(next);
              if (next) {
                setPaletteMounted(true);
                setMenuOpen(false);
                setSection(null);
              }
            }}
            onOpenChangeComplete={(open) => {
              if (!open) setPaletteMounted(false);
            }}
          >
            <DialogTrigger
              id="site-search"
              className="inline-flex h-11 items-center gap-1.5 rounded-md border border-neutral-300 px-2.5 text-sm lg:h-9 dark:border-neutral-700"
              aria-keyshortcuts={searchKeys.ariaKeyshortcuts}
              onMouseEnter={warmSearch}
              onFocus={warmSearch}
            >
              <SearchIcon />
              <span className="max-[859px]:sr-only">Search</span>
              <kbd className="hidden font-sans text-[11px] text-neutral-500 min-[860px]:inline dark:text-neutral-400" aria-hidden="true">
                {shortcutText}
              </kbd>
            </DialogTrigger>
            {paletteMounted ? <CommandPalette onClose={() => setPalette(false)} /> : null}
          </Dialog>
          <Dialog
            open={menuOpen}
            modal="trap-focus"
            onOpenChange={(next) => {
              setMenuOpen(next);
              if (next) {
                setMenuMounted(true);
                setPalette(false);
              }
            }}
            onOpenChangeComplete={(open) => {
              if (!open) setMenuMounted(false);
            }}
          >
            <DialogTrigger
              id="site-menu"
              className="inline-flex h-11 items-center rounded-md border border-neutral-300 px-3 text-sm min-[860px]:hidden dark:border-neutral-700"
              render={(props, state) => (
                <button {...props} type="button">
                  {state.open ? "Close" : "Menu"}
                </button>
              )}
            />
            {menuMounted ? (
              <>
                <DialogBackdrop
                  className="bg-black/40 dark:bg-white/10"
                  style={{ position: "fixed", top: "var(--site-header-height, 3.5rem)", right: 0, bottom: 0, left: 0 }}
                />
                <DialogContent
                  initialFocus="content"
                  finalFocus="#site-menu"
                  aria-modal="true"
                  className="overflow-y-auto border-b border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-black dark:text-neutral-50"
                  style={{
                    position: "fixed",
                    top: "var(--site-header-height, 3.5rem)",
                    right: 0,
                    left: 0,
                    width: "100%",
                    maxHeight: "calc(100dvh - var(--site-header-height, 3.5rem))",
                    margin: 0,
                  }}
                >
                  <DialogTitle className="sr-only">Menu</DialogTitle>
                  <div className="mx-auto max-w-6xl px-3 py-2">
                    <MenuLinks featured={featured} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
                  </div>
                </DialogContent>
              </>
            ) : null}
          </Dialog>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
      <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10.2 10.2 14 14" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function subscribeTheme(onStoreChange: () => void): () => void {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function themeSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, themeSnapshot, () => false);
  return (
    <Toggle
      pressed={dark}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onPressedChange={(next) => {
        document.documentElement.classList.toggle("dark", next);
        localStorage.setItem("theme", next ? "dark" : "light");
      }}
      className="inline-flex size-11 items-center justify-center rounded-md border border-neutral-300 lg:size-9 dark:border-neutral-700"
    >
      <SunIcon className="hidden size-4 dark:block" />
      <MoonIcon className="size-4 dark:hidden" />
    </Toggle>
  );
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path stroke="currentColor" strokeWidth="1.5" d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.2 3.2l1 1M11.8 11.8l1 1M3.2 12.8l1-1M11.8 4.2l1-1" />
    </svg>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path fill="currentColor" d="M9.5 1.5a6 6 0 1 0 5 9.2 5 5 0 1 1-5-9.2Z" />
    </svg>
  );
}
