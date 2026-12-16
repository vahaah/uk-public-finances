"use client";

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@ui-sdk/react/navigation-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { currentHref, entryHrefs, pathOf, primaryNav, sheetGroups, type NavLink, type PrimaryEntry } from "@/lib/site-nav";

const barClass =
  "inline-flex h-11 items-center gap-1 whitespace-nowrap border-b-2 border-transparent text-sm text-neutral-700 hover:text-neutral-950 data-current:border-current data-current:text-neutral-950 data-section-current:border-current data-section-current:text-neutral-950 lg:h-8 dark:text-neutral-300 dark:hover:text-white dark:data-current:text-white dark:data-section-current:text-white";

const panelLinkClass =
  "flex min-h-11 items-center px-3 text-neutral-800 hover:bg-neutral-100 data-current:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-900 dark:data-current:bg-neutral-900";

const panelClass =
  "z-30 max-h-[70vh] min-w-56 overflow-y-auto rounded-lg border border-neutral-200 bg-white py-1 text-sm shadow-lg dark:border-neutral-800 dark:bg-black";

export function PrimaryNav({
  featured,
  pathname,
  section,
  onSectionChange,
}: {
  featured: NavLink | null;
  pathname: string;
  section: string | null;
  onSectionChange: (value: string | null) => void;
}) {
  const router = useRouter();
  const entries = primaryNav(featured);
  const current = currentHref(pathname, entryHrefs(entries));
  return (
    <NavigationMenu
      aria-label="Primary"
      openOnHover={false}
      value={section}
      onValueChange={onSectionChange}
      className="relative hidden min-w-0 flex-1 lg:block"
    >
      <NavigationMenuList className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {entries.map((entry) => (
          <PrimaryItem key={entry.id} entry={entry} current={current} router={router} />
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}

function PrimaryItem({
  entry,
  current,
  router,
}: {
  entry: PrimaryEntry;
  current: string | undefined;
  router: ReturnType<typeof useRouter>;
}) {
  switch (entry.kind) {
    case "link":
      return (
        <NavigationMenuItem value={entry.id}>
          <NavigationMenuLink href={entry.href} current={entry.href === current} render={<Link href={entry.href} />} className={barClass}>
            {entry.label}
          </NavigationMenuLink>
        </NavigationMenuItem>
      );
    case "menu": {
      const active = entry.links.some((item) => item.href === current);
      return (
        <NavigationMenuItem value={entry.id}>
          <NavigationMenuTrigger
            data-section-current={active ? "true" : undefined}
            className={`${barClass} group`}
            onMouseEnter={() => warm(router, entry.links)}
            onFocus={() => warm(router, entry.links)}
          >
            {entry.label}
            <Chevron />
          </NavigationMenuTrigger>
          <NavigationMenuContent
            side="bottom"
            align={entry.id === "reference" ? "end" : "start"}
            sideOffset={8}
            collisionPadding={12}
            className={panelClass}
          >
            <ul>
              {entry.links.map((item) => (
                <li key={item.href}>
                  <NavigationMenuLink
                    href={item.href}
                    current={item.href === current}
                    render={<Link href={item.href} />}
                    className={panelLinkClass}
                  >
                    {item.label}
                  </NavigationMenuLink>
                </li>
              ))}
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      );
    }
    default: {
      const exhaustive: never = entry;
      return exhaustive;
    }
  }
}

export function MenuLinks({
  featured,
  pathname,
  onNavigate,
}: {
  featured: NavLink | null;
  pathname: string;
  onNavigate: () => void;
}) {
  const router = useRouter();
  const groups = sheetGroups(featured);
  const current = currentHref(
    pathname,
    groups.flatMap((group) => group.links.map((link) => link.href)),
  );
  return (
    <nav aria-label="Menu">
      {groups.map((group) => (
        <div key={group.id} role="group" aria-labelledby={`menu-${group.id}`} className="py-2">
          <p id={`menu-${group.id}`} className="px-1 text-xs font-medium text-neutral-700 dark:text-neutral-300">
            {group.label}
          </p>
          <ul>
            {group.links.map((link) => {
              const active = link.href === current;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                    onMouseEnter={() => router.prefetch(pathOf(link.href))}
                    onFocus={() => router.prefetch(pathOf(link.href))}
                    className={`flex min-h-11 items-center border-l-2 px-3 text-sm ${active ? "border-current text-neutral-950 dark:text-white" : "border-transparent text-neutral-800 dark:text-neutral-200"}`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function warm(router: ReturnType<typeof useRouter>, links: readonly NavLink[]) {
  for (const link of links) router.prefetch(pathOf(link.href));
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5 group-data-open:rotate-180" aria-hidden="true">
      <path d="M4 6.5 8 10.5 12 6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
