import { eventLabel } from "@/lib/budgets/events";
import { latestStory, storySteps } from "@/lib/story";
import { StoryTrack } from "@/components/story-track";

/** Where this page sits in the site story. One row on a phone, a wrapping row on a wide screen. */
export async function StoryStepper({ current }: { current: string }) {
  const latest = await latestStory();
  const label = latest ? eventLabel(latest.event) : null;
  const steps = storySteps(latest ? { slug: latest.event.slug, label: label! } : null);
  const index = steps.findIndex((step) => step.href === current);
  if (index < 0) return null;
  const shown = steps.map((step) => ({
    href: step.href,
    label: label && step.label === `${label} explained` ? "Explained" : step.label,
  }));
  return <StoryTrack steps={shown} index={index} />;
}
