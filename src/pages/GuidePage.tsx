import { SearchField } from "@/components/search/SearchField";
import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { CategoryId, Companion, Place } from "@/types";
import {
  categoryMap,
  companionOptions,
} from "@/data/categories";
import { featuredDistricts } from "@/data/districts";
import { useApp } from "@/context/AppContext";
import { cn, haversine, normalize } from "@/lib/utils";
import { localeFor, tr } from "@/i18n/runtime";
import { CategoryFilter } from "@/components/places/CategoryFilter";
import { PlaceCard } from "@/components/places/PlaceCard";
import { PlaceDetail } from "@/components/places/PlaceDetail";
import { PageHeader, EmptyState } from "@/components/ui/Bits";
import { Button, ButtonLink, IconButton } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { VoiceSearchButton } from "@/components/search/VoiceSearch";

const priceOptions = [
  { value: "any", label: tr("Любой бюджет") },
  { value: "0", label: tr("Бесплатно") },
  { value: "1", label: tr("₸ · недорого") },
  { value: "2", label: tr("₸₸ · средне") },
  { value: "3", label: tr("₸₸₸ · премиум") },
] as const;

type PriceValue = (typeof priceOptions)[number]["value"];
type SortValue = "recommended" | "name" | "free";

export function GuidePage() {
  const { favorites, places } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const selectedPrice = priceOptions.find(({ value }) => value === searchParams.get("price"));
  const price = selectedPrice?.value ?? "any";
  const [companion, setCompanion] = useState<Companion | "any">("any");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sort, setSort] = useState<SortValue>("recommended");
  const [showFilters, setShowFilters] = useState(false);
  const [position, setPosition] = useState<Place["coords"] | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const locationRequest = useRef(0);

  const categoryParam = searchParams.get("category");
  const category: CategoryId | "all" =
    categoryParam && Object.hasOwn(categoryMap, categoryParam) ? (categoryParam as CategoryId) : "all";
  const selectedPlace = places.find((place) => place.id === searchParams.get("place")) ?? null;

  const districts = useMemo(
    () =>
      Array.from(new Set(places.map((place) => place.district))).sort((a, b) =>
        a.localeCompare(b, localeFor()),
      ),
    [places],
  );


  const districtParam = searchParams.get("district");
  const districtName = featuredDistricts.find(({ slug }) => slug === districtParam)?.name;
  const requestedDistrict = districtName ? tr(districtName) : districtParam;
  const district = requestedDistrict && districts.includes(requestedDistrict) ? requestedDistrict : "all";

  const setPrice = (value: PriceValue) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === "any") next.delete("price");
      else next.set("price", value);
      return next;
    }, { replace: true });
  };

  const setDistrict = (value: string) => {
    const featured = featuredDistricts.find(({ name }) => tr(name) === value);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === "all") next.delete("district");
      else next.set("district", featured?.slug ?? value);
      return next;
    }, { replace: true });
  };

  const setCategory = (value: CategoryId | "all") => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === "all") next.delete("category");
        else next.set("category", value);
        next.delete("place");
        return next;
      },
      { replace: true },
    );
  };

  const openPlace = (place: Place) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("place", place.id);
        return next;
      },
      { replace: false },
    );
  };

  const closePlace = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("place");
        return next;
      },
      { replace: false },
    );
  };

  const clearLocation = () => {
    locationRequest.current++;
    setPosition(null);
    setLocating(false);
    setLocationError(null);
  };

  const locate = () => {
    if (position) {
      clearLocation();
      return;
    }
    if (!navigator.geolocation) {
      setLocationError(tr("Геолокация в этом браузере недоступна."));
      return;
    }

    const request = ++locationRequest.current;
    setLocationError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request !== locationRequest.current) return;
        setPosition([coords.latitude, coords.longitude]);
        setLocating(false);
      },
      ({ code }) => {
        if (request !== locationRequest.current) return;
        setLocating(false);
        setLocationError(code === 1
          ? tr("Разрешите доступ к геолокации в настройках браузера или выберите район.")
          : tr("Не удалось определить местоположение. Попробуйте снова или выберите район."));
      },
      { timeout: 8_000, maximumAge: 60_000 },
    );
  };

  const resetFilters = () => {
    setQuery("");
    clearLocation();
    setCompanion("any");
    setOnlyFavorites(false);
    setSort("recommended");
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("category");
        next.delete("district");
        next.delete("price");
        next.delete("place");
        return next;
      },
      { replace: true },
    );
  };

  const activeFilterCount =
    (query ? 1 : 0) +
    (category !== "all" ? 1 : 0) +
    (district !== "all" ? 1 : 0) +
    (price !== "any" ? 1 : 0) +
    (companion !== "any" ? 1 : 0) +
    (onlyFavorites ? 1 : 0);

  const distances = useMemo(() => {
    if (!position) return null;
    return new Map(places.map((place) => [place.id, haversine(position, place.coords)]));
  }, [places, position]);

  const filtered = useMemo(() => {
    const normalizedQuery = normalize(query);
    const result = places.filter((place) => {
      if (category !== "all" && place.category !== category) return false;
      if (district !== "all" && place.district !== district) return false;
      if (price !== "any" && place.priceLevel !== Number(price)) return false;
      if (companion !== "any" && !place.companions.includes(companion)) return false;
      if (onlyFavorites && !favorites.includes(place.id)) return false;
      if (normalizedQuery) {
        const searchable = [
          place.name,
          place.address,
          place.district,
          place.description,
          place.shortDescription,
          categoryMap[place.category].label,
          ...place.tags,
        ].join(" ");
        if (!normalize(searchable).includes(normalizedQuery)) return false;
      }
      return true;
    });

    if (distances) {
      return result.sort((a, b) =>
        (distances.get(a.id) ?? Infinity) - (distances.get(b.id) ?? Infinity),
      );
    }
    if (sort === "name") {
      return [...result].sort((a, b) => a.name.localeCompare(b.name, localeFor()));
    }
    if (sort === "free") {
      return [...result].sort((a, b) => a.priceLevel - b.priceLevel);
    }
    return [...result].sort((a, b) => {
      if (a.featured && !b.featured) return -1;
      if (!a.featured && b.featured) return 1;
      return a.name.localeCompare(b.name, localeFor());
    });
  }, [category, district, price, companion, onlyFavorites, favorites, query, sort, places, distances]);

  return (
    <div className="page-wrap">
      <PageHeader
        title={tr("Городской гид")}
        actions={
          <>
            <Button variant={position ? "soft" : "primary"} size="md" icon="location"
              aria-pressed={Boolean(position)} loading={locating} onClick={locate}>
              {tr("Рядом со мной")}
            </Button>
            <ButtonLink to="/map" variant="secondary" size="md" icon="map">
              {tr("На карте")}
            </ButtonLink>
            <ButtonLink to="/map?add=1" variant="secondary" size="md" icon="plus">
              {tr("Добавить место")}
            </ButtonLink>
          </>
        }
      />

      <section className="card mt-6 p-3.5 sm:p-4" aria-label={tr("Поиск и фильтры")}>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <SearchField
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              wrapperClassName="min-w-0 flex-1"
              aria-label={tr("Поиск по местам")}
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
            <VoiceSearchButton />
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="md"
              icon="filter"
              onClick={() => setShowFilters((value) => !value)}
              aria-expanded={showFilters}
              className={cn("flex-1 sm:flex-none", showFilters && "border-accent bg-accent-soft text-accent-ink")}
            >
              {tr("Фильтры")}
              {activeFilterCount ? (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] text-accent-on">
                  {activeFilterCount}
                </span>
              ) : null}
            </Button>
            <Button
              variant={onlyFavorites ? "primary" : "secondary"}
              size="md"
              icon="heart"
              onClick={() => setOnlyFavorites((value) => !value)}
              aria-pressed={onlyFavorites}
              className="flex-1 sm:flex-none"
            >
              {tr("Избранное")}
            </Button>
          </div>
        </div>

        <div className="mt-3 pt-3">
          <CategoryFilter value={category} onChange={setCategory} />
        </div>

        {showFilters ? (
          <div className="mt-4 grid gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field id="filter-district" label={tr("Район")}>
              <Select id="filter-district" value={district} onChange={(event) => setDistrict(event.target.value)}>
                <option value="all">{tr("Все районы")}</option>
                {districts.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="filter-price" label={tr("Бюджет")}>
              <Select id="filter-price" value={price} onChange={(event) => setPrice(event.target.value as PriceValue)}>
                {priceOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="filter-companion" label={tr("С кем")}>
              <Select
                id="filter-companion"
                value={companion}
                onChange={(event) => setCompanion(event.target.value as Companion | "any")}
              >
                <option value="any">{tr("Любая компания")}</option>
                {companionOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="filter-sort" label={tr("Сортировка")}>
              <Select id="filter-sort" value={position ? "nearby" : sort} onChange={(event) => {
                clearLocation();
                setSort(event.target.value as SortValue);
              }}>
                {position ? <option value="nearby">{tr("Ближайшие сначала")}</option> : null}
                <option value="recommended">{tr("По рекомендации")}</option>
                <option value="name">{tr("По названию")}</option>
                <option value="free">{tr("Сначала бесплатные")}</option>
              </Select>
            </Field>
          </div>
        ) : null}
      </section>

      {position ? (
        <p role="status" className="mt-4 text-sm text-muted">
          {tr("Ближайшие сначала. Расстояние по прямой.")}
        </p>
      ) : null}
      {locationError ? <p role="status" className="mt-4 text-sm text-muted">{locationError}</p> : null}

      {district !== "all" || price !== "any" || (activeFilterCount > 0 && filtered.length > 0) ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {district !== "all" ? (
              <Button variant="soft" size="sm" iconRight="close" onClick={() => setDistrict("all")}
                aria-label={tr("Убрать фильтр по району")}>
                {district}
              </Button>
            ) : null}
            {price !== "any" ? (
              <Button variant="soft" size="sm" iconRight="close" onClick={() => setPrice("any")}
                aria-label={tr("Убрать фильтр по бюджету")}>
                {selectedPrice?.label}
              </Button>
            ) : null}
          </div>
          {activeFilterCount > 0 && filtered.length > 0 ? (
            <Button className="ml-auto" variant="ghost" size="sm" icon="refresh" onClick={resetFilters}>
              {tr("Сбросить фильтры")}
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="place-grid mt-4">
        {filtered.length ? (
          filtered.map((place) => (
            <PlaceCard key={place.id} place={place} onOpen={openPlace} distanceKm={distances?.get(place.id)} />
          ))
        ) : (
          <div className="col-span-full">
            <EmptyState
              icon="guide"
              title={tr("Здесь пока пусто")}
              description={
                onlyFavorites
                  ? tr("В избранном нет мест, подходящих под фильтры. Добавьте пару точек или сбросьте ограничения.")
                  : tr("Под такие фильтры мест не нашлось. Попробуйте расширить район, бюджет или запрос.")
              }
              action={activeFilterCount ? (
                <Button variant="secondary" icon="refresh" onClick={resetFilters}>
                  {tr("Сбросить фильтры")}
                </Button>
              ) : null}
            />
          </div>
        )}
      </div>

      <PlaceDetail place={selectedPlace} onClose={closePlace} onSelectPlace={openPlace} />
    </div>
  );
}
