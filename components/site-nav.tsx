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

import { currentHref, groupHrefs, pathOf, siteNav, type NavGroup, type NavLink } from "@/lib/site-nav";

const barClass =
  "inline-flex h-11 items-center gap-1 whitespace-nowrap border-b-2 border-transparent text-sm text-neutral-700 hover:text-neutral-950 data-section-current:border-current data-section-current:text-neutral-950 min-[860px]:h-8 dark:text-neutral-300 dark:hover:text-white dark:data-section-current:text-white";

const panelLinkClass =
  "flex min-h-11 items-center px-3 text-neutral-800 hover:bg-neutral-100 data-current:bg-neutral-100 data-current:font-medium dark:text-neutral-200 dark:hover:bg-neutral-900 dark:data-current:bg-neutral-900";

const panelClass =
  "z-30 max-h-[70vh] min-w-56 overflow-y-auto rounded-lg border border-neutral-200 bg-white py-1 text-sm shadow-[0_16px_40px_-12px_rgba(0,0,0,0.45)] dark:border-neutral-700 dark:bg-neutral-950 dark:shadow-[0_18px_48px_-8px_rgba(0,0,0,0.85)]";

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
  const groups = siteNav(featured);
  const current = currentHref(pathname, groupHrefs(groups));
  return (
    <NavigationMenu
      aria-label="Primary"
      openOnHover={false}
      value={section}
      onValueChange={onSectionChange}
      className="relative hidden min-w-0 flex-1 min-[860px]:block"
    >
      <NavigationMenuList className="flex flex-nowrap items-center gap-x-3">
        {groups.map((group) => (
          <NavMenu key={group.id} group={group} current={current} router={router} />
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}

function NavMenu({
  group,
  current,
  router,
}: {
  group: NavGroup;
  current: string | undefined;
  router: ReturnType<typeof useRouter>;
}) {
  const active = group.links.some((item) => item.href === current);
  return (
    <NavigationMenuItem value={group.id}>
      <NavigationMenuTrigger
        data-section-current={active ? "true" : undefined}
        className={`${barClass} group`}
        onMouseEnter={() => warm(router, group.links)}
        onFocus={() => warm(router, group.links)}
      >
        {group.label}
        <Chevron />
      </NavigationMenuTrigger>
      <NavigationMenuContent
        side="bottom"
        align={group.id === "reference" ? "end" : "start"}
        sideOffset={12}
        collisionPadding={12}
        className={panelClass}
      >
        <ul>
          {group.links.map((item) => (
            <li key={item.href}>
              {item.dividerBefore ? <div aria-hidden="true" className="mx-3 my-1 border-t border-neutral-200 dark:border-neutral-800" /> : null}
              <NavigationMenuLink
                href={item.href}
                current={item.href === current}
                render={<Link href={item.href} />}
                className={panelLinkClass}
              >
                <LinkLabel link={item} />
              </NavigationMenuLink>
            </li>
          ))}
        </ul>
      </NavigationMenuContent>
    </NavigationMenuItem>
  );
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
  const groups = siteNav(featured);
  const current = currentHref(pathname, groupHrefs(groups));
  return (
    <nav aria-label="Menu">
      {groups.map((group) => (
        <div key={group.id} role="group" aria-labelledby={`menu-${group.id}`} className="pt-4 first:pt-1">
          <p id={`menu-${group.id}`} className="px-3 pb-1 text-[11px] font-medium tracking-wide text-neutral-600 uppercase dark:text-neutral-400">
            {group.label}
          </p>
          <ul>
            {group.links.map((link) => {
              const on = link.href === current;
              return (
                <li key={link.href} className={link.dividerBefore ? "mt-1 border-t border-neutral-200 pt-1 dark:border-neutral-800" : undefined}>
                  <Link
                    href={link.href}
                    aria-current={on ? "page" : undefined}
                    onClick={onNavigate}
                    onMouseEnter={() => router.prefetch(pathOf(link.href))}
                    onFocus={() => router.prefetch(pathOf(link.href))}
                    className={`flex min-h-11 items-center border-l-2 px-3 text-sm ${on ? "border-current font-medium text-neutral-950 dark:text-white" : "border-transparent text-neutral-800 dark:text-neutral-200"}`}
                  >
                    <LinkLabel link={link} />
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

function LinkLabel({ link }: { link: NavLink }) {
  return (
    <>
      <span>{link.label}</span>
      {link.badge ? <span className="ml-2 text-xs font-normal text-neutral-600 dark:text-neutral-400">{link.badge}</span> : null}
    </>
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
