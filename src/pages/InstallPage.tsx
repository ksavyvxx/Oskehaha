import { useSyncExternalStore } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Bits";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/context/ToastContext";
import { tr } from "@/i18n/runtime";
import { canPromptInstall, isStandalone, promptInstall, subscribeToInstallState } from "@/lib/installApp";

const platforms = [
  {
    name: "iPhone · Safari",
    steps: [
      "Откройте этот сайт в Safari и нажмите «Поделиться».",
      "Выберите «На экран Домой».",
      "Включите «Открыть как веб-приложение», если переключатель доступен, и нажмите «Добавить».",
    ],
  },
  {
    name: "Android · Chrome",
    steps: [
      "Откройте этот сайт в Chrome и нажмите кнопку меню.",
      "Выберите «Установить приложение» или «Добавить на главный экран».",
      "Подтвердите установку и откройте приложение с главного экрана.",
    ],
  },
];

export function InstallPage() {
  const installed = useSyncExternalStore(subscribeToInstallState, isStandalone);
  const promptAvailable = useSyncExternalStore(subscribeToInstallState, canPromptInstall);
  const { toast } = useToast();

  return (
    <div className="page-wrap">
      <PageHeader
        title={tr("Установить приложение")}
        description={installed
          ? tr("Oskemen Culture уже открыт как веб-приложение.")
          : tr("Открывайте гид по Өскемену с главного экрана телефона.")}
        actions={promptAvailable ? (
          <Button icon="download" onClick={() => void promptInstall().catch(() => {
            toast({ title: tr("Воспользуйтесь инструкцией для вашего телефона."), variant: "info" });
          })}>
            {tr("Установить приложение")}
          </Button>
        ) : null}
      />

      {installed ? (
        <ButtonLink className="mt-6" to="/guide" icon="guide">
          {tr("Открыть гид")}
        </ButtonLink>
      ) : (
        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          {platforms.map(({ name, steps }) => (
            <section className="card min-w-0 space-y-4 p-5 sm:p-6" key={name}>
              <h2 className="section-title">{name}</h2>
              <ol className="ml-5 list-decimal space-y-3 text-sm leading-relaxed text-muted marker:font-semibold marker:text-accent-ink">
                {steps.map((step) => <li className="pl-1" key={step}>{tr(step)}</li>)}
              </ol>
            </section>
          ))}
        </div>
      )}

      <aside className="mt-6 flex max-w-2xl items-start gap-3 rounded-2xl border border-line p-4 text-sm text-muted">
        <Icon name="routes" size={18} className="mt-0.5 shrink-0 text-accent-ink" />
        <p>{tr("Для гида нужна сеть. Остановки и адреса можно заранее скачать из карточки маршрута в виде HTML-файла.")}</p>
      </aside>
    </div>
  );
}
