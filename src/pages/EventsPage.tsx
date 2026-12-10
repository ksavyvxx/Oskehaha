import { SearchField } from "@/components/search/SearchField";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { CategoryId, CityEvent } from "@/types";
import { categoryMap } from "@/data/categories";
import { useApp } from "@/context/AppContext";
import {
  isThisWeekend,
  isWithinDays,
  normalize,
} from "@/lib/utils";
import { tr } from "@/i18n/runtime";
import { CategoryFilter } from "@/components/places/CategoryFilter";
import { EventCard } from "@/components/events/EventCard";
import { EventDetailModal } from "@/components/events/EventDetailModal";
import { Button, ButtonLink, IconButton } from "@/components/ui/Button";
import { EmptyState, PageHeader } from "@/components/ui/Bits";

type TimeFilter = "all" | "week" | "weekend" | "free";

const timeFilters: Array<{ value: TimeFilter; label: string }> = [
  { value: "all", label: tr("Все") },
  { value: "week", label: tr("7 дней") },
  { value: "weekend", label: tr("Выходные") },
  { value: "free", label: tr("Бесплатно") },
];

const isFreeEvent = (event: CityEvent) => event.isFree ?? event.priceLabel === tr("Вход свободный");

export function EventsPage() {
  const { events, savedEventIds, placeMap } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [onlySaved, setOnlySaved] = useState(false);

  const selectedEvent = events.find((event) => event.id === searchParams.get("event")) ?? null;

  const openEvent = (event: CityEvent) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("event", event.id);
        return next;
      },
      { replace: false },
    );
  };

  const closeEvent = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("event");
        return next;
      },
      { replace: false },
    );
  };

  const filtered = useMemo(() => {
    const normalized = normalize(query);
    return [...events]
      .filter((event) => {
        if (category !== "all" && event.category !== category) return false;
        if (onlySaved && !savedEventIds.includes(event.id)) return false;
        if (timeFilter === "week" && !isWithinDays(event.dateISO, 7)) return false;
        if (timeFilter === "weekend" && !isThisWeekend(event.dateISO)) return false;
        if (timeFilter === "free" && !isFreeEvent(event)) return false;
        if (!normalized) return true;
        const place = placeMap[event.placeId];
        return normalize(
          [event.title, event.description, place?.name ?? "", categoryMap[event.category].label].join(" "),
        ).includes(normalized);
      })
      .sort((a, b) => new Date(a.dateISO).getTime() - new Date(b.dateISO).getTime());
  }, [events, category, onlySaved, savedEventIds, timeFilter, query, placeMap]);

  const activeFilterCount =
    (query ? 1 : 0) +
    (category !== "all" ? 1 : 0) +
    (timeFilter !== "all" ? 1 : 0) +
    (onlySaved ? 1 : 0);

  const resetFilters = () => {
    setQuery("");
    setCategory("all");
    setTimeFilter("all");
    setOnlySaved(false);
  };

  return (
    <div className="page-wrap">
      <PageHeader
        dataTour="events"
        title={tr("Афиша города")}
        actions={
          <>
            <Button
              variant={onlySaved ? "primary" : "secondary"}
              icon="bookmark"
              onClick={() => setOnlySaved((value) => !value)}
              aria-pressed={onlySaved}
            >
              {tr("Сохранённые")}
              <span className="tabular-nums opacity-70">{savedEventIds.length}</span>
            </Button>
            <ButtonLink to="/plan" variant="primary" icon="plan">
              {tr("Собрать вечер")}
            </ButtonLink>
          </>
        }
      />

      <section className="card mt-6 p-3.5 sm:p-4" aria-label={tr("Поиск и фильтры")}>
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <SearchField
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={tr("Поиск событий")}
            wrapperClassName="flex-1"
            trailing={
              query ? (
                <IconButton
                  icon="close"
                  label={tr("Очистить поиск")}
                  size="sm"
                  onClick={() => setQuery("")}
                />
              ) : null
            }
          />
          <div className="segmented no-scrollbar max-w-full overflow-x-auto">
            {timeFilters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setTimeFilter(item.value)}
                aria-pressed={timeFilter === item.value}
                className={
                  timeFilter === item.value
                    ? "segmented-item segmented-item-active"
                    : "segmented-item"
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 pt-3">
          <CategoryFilter value={category} onChange={setCategory} />
        </div>
      </section>

      {activeFilterCount && filtered.length ? (
        <div className="mt-4 flex justify-end">
          <Button variant="ghost" size="sm" icon="refresh" onClick={resetFilters}>
            {tr("Сбросить фильтры")}
          </Button>
        </div>
      ) : null}

      <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.length ? (
          filtered.map((event) => <EventCard key={event.id} event={event} onOpen={openEvent} />)
        ) : (
          <div className="col-span-full">
            <EmptyState
              icon="calendarOff"
              title={onlySaved ? tr("Сохранённых событий нет") : tr("Под эти фильтры ничего нет")}
              description={
                onlySaved
                  ? tr("Сохраняйте события закладкой — они появятся здесь и в вашем профиле.")
                  : tr("Попробуйте другую категорию или расширьте временной диапазон.")
              }
              action={
                <Button variant="secondary" icon="refresh" onClick={resetFilters}>
                  {tr("Показать все события")}
                </Button>
              }
            />
          </div>
        )}
      </div>

      <EventDetailModal event={selectedEvent} onClose={closeEvent} />
    </div>
  );
}
