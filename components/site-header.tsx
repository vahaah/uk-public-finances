import { Header } from "@/components/chrome";
import { latestBudgetNav } from "@/lib/nav-event";

/** Header. The latest Budget takes its name from that event and sits in the Budgets menu. */
export async function SiteHeader() {
  const featured = await latestBudgetNav();
  return <Header featured={featured} />;
}
