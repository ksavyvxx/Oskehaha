import { useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { categories } from "@/data/categories";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/context/ToastContext";
import { tr } from "@/i18n/runtime";
import { formatDate, normalize } from "@/lib/utils";
import type { CityEvent, EventStatus } from "@/types";
import { SearchField } from "@/components/search/SearchField";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Bits";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";

const statusLabels: Record<EventStatus, string> = {
  draft: "Черновик",
  published: "Опубликовано",
  archived: "В архиве",
};

const statusFilters = ["all", "draft", "published", "archived"] as const;

function localDateTime(date: Date): string {
  const timestamp = date.getTime() - date.getTimezoneOffset() * 60_000;
  return new Date(timestamp).toISOString().slice(0, 16);
}

function EventEditor({ event, onClose }: { event?: CityEvent; onClose: () => void }) {
  const { places, placeMap, saveEvent } = useApp();
  const { toast } = useToast();
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [category, setCategory] = useState<CityEvent["category"]>(event?.category ?? "culture");
  const [placeId, setPlaceId] = useState(event?.placeId ?? "");
  const [start, setStart] = useState(() => event ? localDateTime(new Date(event.dateISO)) : "");
  const [end, setEnd] = useState(() => {
    if (!event) return "";
    if (event.endISO) return localDateTime(new Date(event.endISO));
    return `${localDateTime(new Date(event.dateISO)).slice(0, 10)}T${event.endTime}`;
  });
  const [sourceUrl, setSourceUrl] = useState(event?.sourceUrl ?? "");
  const [isFree, setIsFree] = useState(event?.isFree ?? event?.priceLabel === tr("Вход свободный"));
  const [price, setPrice] = useState(event?.priceLabel ?? "");
  const [error, setError] = useState<string>();
  const sortedPlaces = useMemo(() => [...places].sort((a, b) => a.name.localeCompare(b.name)), [places]);

  function save(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const startDate = new Date(start);
    const endDate = new Date(end);
    if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime()) || endDate <= startDate) {
      setError(tr("Окончание должно быть позже начала"));
      return;
    }
    const result = saveEvent(event?.id ?? null, {
      title,
      description,
      category,
      placeId,
      image: event?.image ?? placeMap[placeId]?.image ?? "/images/panorama.webp",
      dateISO: startDate.toISOString(),
      endISO: endDate.toISOString(),
      endTime: end.slice(11),
      isFree,
      priceLabel: isFree ? "Вход свободный" : price.trim() || tr("Условия уточняются"),
      sourceUrl,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast({ title: tr(event ? "Изменения события сохранены" : "Событие сохранено как черновик") });
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={tr(event ? "Редактор события" : "Новое событие")} size="lg">
      <form className="space-y-4 p-4 sm:p-6" onSubmit={save}>
        <Field id="event-admin-title" label={tr("Название события")}>
          <Input id="event-admin-title" value={title} onChange={(e) => setTitle(e.target.value)}
            minLength={2} maxLength={120} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="event-admin-place" label={tr("Место проведения")}>
            <Select id="event-admin-place" value={placeId} onChange={(e) => setPlaceId(e.target.value)} required>
              <option value="">{tr("Выберите место проведения")}</option>
              {sortedPlaces.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
            </Select>
          </Field>
          <Field id="event-admin-category" label={tr("Категория")}>
            <Select id="event-admin-category" value={category}
              onChange={(e) => setCategory(e.target.value as CityEvent["category"])}>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </Select>
          </Field>
        </div>
        <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="mb-2 text-meta text-muted">{tr("Дата и время указаны в часовом поясе вашего устройства")}</legend>
          <Field id="event-admin-start" label={tr("Начало")}>
            <Input id="event-admin-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
          </Field>
          <Field id="event-admin-end" label={tr("Окончание")}>
            <Input id="event-admin-end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} required />
          </Field>
        </fieldset>
        <Field id="event-admin-description" label={tr("Описание")}>
          <Textarea id="event-admin-description" value={description} onChange={(e) => setDescription(e.target.value)}
            rows={4} minLength={12} maxLength={1500} required />
        </Field>
        <Field id="event-admin-source" label={tr("Ссылка на организатора")}>
          <Input id="event-admin-source" type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://" maxLength={500} />
        </Field>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
          {tr("Вход свободный")}
        </label>
        {!isFree ? (
          <Field id="event-admin-price" label={tr("Условия входа")}>
            <Input id="event-admin-price" value={price} onChange={(e) => setPrice(e.target.value)} maxLength={150} />
          </Field>
        ) : null}
        {error ? <p role="alert" className="text-sm text-danger-ink">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tr("Отмена")}</Button>
          <Button type="submit" variant="primary">{tr(event ? "Сохранить" : "Сохранить черновик")}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function AdminEvents() {
  const { eventCatalog, setEventStatus, placeMap } = useApp();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const editId = params.get("edit");
  const editing = eventCatalog.find(({ event }) => event.id === editId);
  const requestedStatus = params.get("status");
  const filter = statusFilters.find((item) => item === requestedStatus) ?? "all";
  const normalized = normalize(query);
  const visible = eventCatalog.filter(({ event, status }) =>
    (filter === "all" || status === filter)
    && normalize(`${event.title} ${placeMap[event.placeId]?.name ?? ""}`).includes(normalized),
  ).sort((a, b) => Date.parse(a.event.dateISO) - Date.parse(b.event.dateISO));

  function edit(id: string | null) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (id) next.set("edit", id);
      else next.delete("edit");
      return next;
    }, { replace: true });
  }

  function changeStatus(id: string, status: EventStatus) {
    const result = setEventStatus(id, status);
    toast(result.ok
      ? { title: tr(statusLabels[status]) }
      : { title: result.error ?? tr("Не удалось выполнить действие"), variant: "error" });
  }

  return (
    <section className="mt-6 space-y-4" aria-labelledby="admin-events-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="admin-events-heading" className="section-title">{tr("Управление афишей")}</h2>
          <p className="mt-1 text-sm text-muted">{tr("Правки афиши сохраняются в этом браузере.")}</p>
        </div>
        <Button variant="primary" icon="plus" onClick={() => edit("new")}>{tr("Новое событие")}</Button>
      </div>
      <div className="card grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_13rem]">
        <SearchField aria-label={tr("Поиск событий")} value={query} onChange={(e) => setQuery(e.target.value)} />
        <Select aria-label={tr("Статус события")} value={filter} onChange={(event) => {
          const status = event.target.value;
          setParams((current) => {
            const next = new URLSearchParams(current);
            if (status === "all") next.delete("status");
            else next.set("status", status);
            return next;
          }, { replace: true });
        }}>
          {statusFilters.map((item) => <option key={item} value={item}>{tr(item === "all" ? "Все" : statusLabels[item])}</option>)}
        </Select>
      </div>
      {editId && editId !== "new" && !editing ? <p role="status" className="text-muted">{tr("Событие не найдено")}</p> : null}
      {visible.length ? (
        <ul className="grid gap-3">
          {visible.map(({ event, status }) => (
            <li key={event.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap gap-2">
                  <span className={status === "published" ? "badge badge-accent" : "badge"}>{tr(statusLabels[status])}</span>
                  {event.demo ? <span className="badge">{tr("Пример события")}</span> : null}
                </div>
                <h3 className="break-words text-lg font-semibold">{event.title}</h3>
                <p className="mt-1 text-sm text-muted">{formatDate(event.dateISO, {
                  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
                })}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" icon="edit" variant="secondary" onClick={() => edit(event.id)}>{tr("Редактировать")}</Button>
                {status === "published" ? (
                  <>
                    <ButtonLink size="sm" variant="ghost" to={`/events?event=${encodeURIComponent(event.id)}`}>{tr("Открыть карточку")}</ButtonLink>
                    <Button size="sm" variant="ghost" onClick={() => changeStatus(event.id, "archived")}>{tr("Снять с афиши")}</Button>
                  </>
                ) : (
                  <Button size="sm" variant="primary" onClick={() => changeStatus(event.id, "published")}>{tr("Опубликовать в афише")}</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyState icon="events" title={tr("События не найдены")} />}
      {editing || editId === "new" ? <EventEditor key={editId} event={editing?.event} onClose={() => edit(null)} /> : null}
    </section>
  );
}
