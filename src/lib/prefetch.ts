const lightPages: Record<string, () => Promise<unknown>> = {
  "/guide": () => import("@/pages/GuidePage"),
  "/plan": () => import("@/pages/PlanPage"),
  "/feed": () => import("@/pages/FeedPage"),
  "/events": () => import("@/pages/EventsPage"),
  "/navigation": () => import("@/pages/NavigationPage"),
};

const requested = new Set<string>();

export function prefetchPage(path: string) {
  const network = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const load = lightPages[path];
  if (!load || network?.saveData || requested.has(path)) return;
  requested.add(path);
  void load().catch(() => requested.delete(path));
}
