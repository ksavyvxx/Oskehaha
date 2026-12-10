import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useApp } from "@/context/AppContext";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { getContentCheck, reportMode, reportReasons, submitContentReport, type ReportTarget } from "@/lib/contentReports";
import { tr } from "@/i18n/runtime";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Field, Select, Textarea } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";

export function ContentReportForm({ target }: { target: ReportTarget }) {
  const { currentUser } = useApp();
  const requireAuth = useRequireAuth();
  const formId = useId();
  const reasonField = useRef<HTMLSelectElement>(null);
  const shared = reportMode(currentUser) === "shared";
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof reportReasons)[number][0]>("address");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const { kind, id, name } = target;

  useEffect(() => {
    if (open) reasonField.current?.focus();
  }, [open]);

  useEffect(() => {
    let active = true;
    setCheckedAt(null);
    void getContentCheck({ kind, id, name }, shared).then((date) => {
      if (active) setCheckedAt(date);
    }).catch(() => {
      // Дата необязательна, карточка остаётся доступной при сбое чтения.
    });
    return () => { active = false; };
  }, [kind, id, name, shared]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentUser || busy) return;
    setError("");
    setBusy(true);
    try {
      const result = await submitContentReport(target, reason, details, currentUser);
      if (result === "limit") {
        setError(tr("Достигнут лимит обращений. Попробуйте завтра."));
        return;
      }
      setNotice(result === "duplicate"
        ? tr("Обращение по этой карточке уже ждёт проверки.")
        : shared ? tr("Обращение отправлено редактору.") : tr("Обращение сохранено для проверки в этом браузере."));
      setDetails("");
      setOpen(false);
    } catch {
      setError(tr("Не удалось отправить обращение. Попробуйте ещё раз."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 border-t border-line pt-4">
      {checkedAt ? (
        <p className="mb-3 flex items-center gap-2 text-sm text-muted">
          <Icon name="check" size={15} className="text-accent-ink" />
          {tr(shared ? "Проверено редактором {date}" : "Проверено в этом браузере {date}", {
            date: formatDate(checkedAt, { day: "numeric", month: "long", year: "numeric" }),
          })}
        </p>
      ) : null}
      {notice ? <p className="text-sm text-muted" role="status">{notice}</p> : null}
      {!notice ? (
        <Button
          size="sm"
          variant="ghost"
          icon="edit"
          aria-expanded={open}
          onClick={() => requireAuth(() => setOpen((value) => !value), tr("Войдите, чтобы сообщить об ошибке"))}
        >
          {tr("Сообщить об ошибке")}
        </Button>
      ) : null}
      {open ? (
        <form className="max-w-xl space-y-3" onSubmit={submit}>
          <Field id={`${formId}-reason`} label={tr("Что нужно проверить?")}>
            <Select
              ref={reasonField}
              id={`${formId}-reason`}
              value={reason}
              onChange={(event) => {
                const next = reportReasons.find(([value]) => value === event.target.value);
                if (next) setReason(next[0]);
              }}
            >
              {reportReasons.map(([value, label]) => <option key={value} value={value}>{tr(label)}</option>)}
            </Select>
          </Field>
          <Field id={`${formId}-details`} label={tr("Подробности или ссылка на источник")} error={error}>
            <Textarea id={`${formId}-details`} rows={3} value={details} maxLength={600}
              onChange={(event) => setDetails(event.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" variant="primary" loading={busy}>{tr("Отправить обращение")}</Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
              {tr("Отмена")}
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
