import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { listContentReports } from "@/lib/contentReports";
import { tr } from "@/i18n/runtime";
import { Icon, type IconName } from "@/components/ui/Icon";

export function AdminOverview() {
  const { posts, eventCatalog, siteSettings } = useApp();
  const [reportCount, setReportCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void listContentReports(false).then((items) => {
      if (active) setReportCount(items.length);
    }).catch(() => {
      // Ошибка чтения видна при открытии самой очереди.
    });
    return () => { active = false; };
  }, []);

  const cards: Array<{ title: string; to: string; count: number | null; icon: IconName }> = [
    { title: "Публикации на проверке", to: "/admin?tab=posts&status=pending",
      count: posts.filter((post) => !post.demo && !post.approved).length, icon: "feed" },
    { title: "Обращения по карточкам", to: "/admin/reports", count: reportCount, icon: "edit" },
    { title: "Черновики событий", to: "/admin?tab=events&status=draft",
      count: eventCatalog.filter(({ status }) => status === "draft").length, icon: "notebook" },
    { title: "События в афише", to: "/admin?tab=events&status=published",
      count: eventCatalog.filter(({ status }) => status === "published").length, icon: "events" },
  ];

  return (
    <section className="mt-6 space-y-6" aria-labelledby="admin-overview-heading">
      <div>
        <h2 id="admin-overview-heading" className="section-title">{tr("Рабочая очередь")}</h2>
        <p className="mt-1 text-sm text-muted">{tr("Данные этого браузера")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {cards.map(({ title, to, count, icon }) => (
          <Link key={to} to={to} className="card card-interactive flex min-h-32 flex-col justify-between gap-4 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <span className="flex items-center justify-between gap-2">
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-ink"><Icon name={icon} size={18} /></span>
              {count === null ? null : <span className="font-display text-3xl tabular-nums">{count}</span>}
            </span>
            <span className="flex items-center justify-between gap-2 font-semibold">
              {tr(title)}<Icon name="chevronRight" size={16} className="shrink-0 text-muted" />
            </span>
          </Link>
        ))}
      </div>
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="text-lg font-semibold">{tr("Состояние сайта")}</h3>
          <p className="mt-1 text-sm text-muted">
            {tr(siteSettings.maintenanceMode ? "Включён режим обслуживания" : "Сайт доступен посетителям")}
          </p>
        </div>
        <Link to="/admin?tab=settings" className="chip min-h-11 border-line">{tr("Настройки")}</Link>
      </div>
    </section>
  );
}
