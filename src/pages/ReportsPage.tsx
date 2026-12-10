import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { EmptyState, PageHeader } from "@/components/ui/Bits";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/context/ToastContext";
import {
  listContentReports, reportMode, reportReasons, reviewContentReport, type ReportDecision,
} from "@/lib/contentReports";
import { formatDateShort } from "@/lib/utils";
import { tr } from "@/i18n/runtime";

export function ReportsPage() {
  const { currentUser, isAdmin, adminAccessPending } = useApp();
  const userId = currentUser?.id;
  const shared = reportMode(currentUser) === "shared";
  const canOpen = Boolean(userId && isAdmin);
  const owner = `${shared ? "shared" : "local"}:${userId ?? ""}`;
  const { toast } = useToast();
  const [queue, setQueue] = useState<{
    owner: string;
    reports: Awaited<ReturnType<typeof listContentReports>> | null;
  } | null>(null);
  const loadedQueue = queue?.owner === owner ? queue : null;
  const [refresh, setRefresh] = useState(0);
  const [reviewing, setReviewing] = useState<string | null>(null);

  useEffect(() => {
    if (!canOpen) return;
    let active = true;
    setQueue(null);
    void listContentReports(shared).then((items) => {
      if (active) setQueue({ owner, reports: items });
    }).catch(() => {
      if (active) setQueue({ owner, reports: null });
    });
    return () => { active = false; };
  }, [canOpen, owner, shared, refresh]);

  if (!currentUser) return <Navigate to="/auth" replace state={{ from: "/admin/reports" }} />;
  if (adminAccessPending) return <div className="page-wrap" role="status">{tr("Проверяем права доступа…")}</div>;
  if (!canOpen) return <Navigate to="/" replace />;

  async function review(id: string, decision: ReportDecision) {
    if (reviewing) return;
    setReviewing(id);
    try {
      await reviewContentReport(id, decision, shared);
      setQueue((previous) => previous?.owner === owner && previous.reports
        ? { owner, reports: previous.reports.filter((report) => report.id !== id) }
        : previous);
      toast({ title: tr(decision === "resolved" ? "Дата проверки обновлена" : "Обращение отклонено") });
    } catch {
      toast({ title: tr("Не удалось обновить обращение. Обновите список и попробуйте снова."), variant: "error" });
    } finally {
      setReviewing(null);
    }
  }

  return (
    <div className="page-wrap">
      <PageHeader title={tr("Обращения по карточкам")}
        description={!shared ? tr("Обращения, сохранённые в этом браузере.") : undefined}
        actions={
          <>
            <Button variant="secondary" icon="refresh" onClick={() => setRefresh((value) => value + 1)}
              disabled={Boolean(reviewing)}>
              {tr("Обновить список")}
            </Button>
            {isAdmin ? <ButtonLink to="/admin" variant="ghost">{tr("Админ-панель")}</ButtonLink> : null}
          </>
        }
      />
      <div className="mt-6">
        {!loadedQueue ? (
          <p role="status" className="text-muted">{tr("Страница загружается")}</p>
        ) : loadedQueue.reports === null ? (
          <EmptyState icon="alert" title={tr("Не удалось загрузить обращения")}
            description={tr("Для общей очереди нужен доступ редактора.")} />
        ) : loadedQueue.reports.length ? (
          <ul className="grid gap-3">
            {loadedQueue.reports.map((report) => {
              const reason = reportReasons.find(([value]) => value === report.reason);
              const target = report.target_kind === "place" ? "/guide?place=" : "/events?event=";
              return (
                <li key={report.id} className="card min-w-0 space-y-3 p-4 sm:p-5">
                  <div>
                    <p className="text-meta text-muted">{formatDateShort(report.created_at)}</p>
                    <h2 className="mt-1 break-words text-xl font-semibold text-fg">{report.target_name}</h2>
                    {reason ? <p className="mt-1 font-medium">{tr(reason[1])}</p> : null}
                  </div>
                  {report.details ? <p className="whitespace-pre-wrap break-words text-sm text-muted">{report.details}</p> : null}
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink to={target + encodeURIComponent(report.target_id)} variant="secondary" size="sm">
                      {tr("Открыть карточку")}
                    </ButtonLink>
                    {isAdmin && !shared ? (
                      <ButtonLink size="sm" variant="soft" to={report.target_kind === "place"
                        ? `/admin?tab=places&place=${encodeURIComponent(report.target_id)}`
                        : `/admin?tab=events&edit=${encodeURIComponent(report.target_id)}`}>
                        {tr("Открыть редактор")}
                      </ButtonLink>
                    ) : null}
                    <Button size="sm" icon="check" variant="primary" disabled={Boolean(reviewing)}
                      onClick={() => void review(report.id, "resolved")}>
                      {tr("Подтвердить исправление")}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={Boolean(reviewing)}
                      onClick={() => void review(report.id, "dismissed")}>
                      {tr("Отклонить обращение")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState icon="check" title={tr("Нет обращений на проверку")} />}
      </div>
    </div>
  );
}
