"use client";

import { useEffect } from "react";

/** Give every focusable Recharts surface a name from the nearest chart heading. */
export function ChartSurfaceNames() {
  useEffect(() => {
    const apply = () => nameChartSurfaces(document);
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}

export function nameChartSurfaces(root: ParentNode): void {
  for (const svg of root.querySelectorAll<SVGSVGElement>("svg.recharts-surface")) {
    nameChartSurface(svg);
  }
}

function nameChartSurface(svg: SVGSVGElement): void {
  const heading = chartHeading(svg);
  const label = heading?.textContent?.replace(/\s+/g, " ").trim() || "Chart";
  if (heading) {
    if (!heading.id) {
      const hostId = svg.closest("figure, section")?.id;
      heading.id = hostId ? `${hostId}-title` : headingId(label);
    }
    svg.setAttribute("aria-labelledby", heading.id);
    svg.removeAttribute("aria-label");
  } else if (!svg.getAttribute("aria-label")) {
    svg.setAttribute("aria-label", label);
  }
  const title = ensureTitle(svg);
  if (title.textContent !== label) title.textContent = label;
}

function chartHeading(svg: SVGSVGElement): HTMLElement | null {
  const host = svg.closest("section, figure");
  if (!host) return null;
  const heading = host.querySelector("h2, h3");
  return heading instanceof HTMLElement ? heading : null;
}

function headingId(label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `chart-${slug || "title"}`;
}

function ensureTitle(svg: SVGSVGElement): SVGTitleElement {
  const existing = svg.querySelector(":scope > title");
  if (existing instanceof SVGTitleElement) return existing;
  const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
  svg.insertBefore(title, svg.firstChild);
  return title;
}
