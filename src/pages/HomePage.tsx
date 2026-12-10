import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { CityEvent, Place, Post } from "@/types";
import { categories } from "@/data/categories";
import { featuredDistricts } from "@/data/districts";
import { useApp } from "@/context/AppContext";
import { tr } from "@/i18n/runtime";
import { durationLabel, pluralizeStops } from "@/lib/utils";
import { Icon } from "@/components/ui/Icon";
import { SectionHeading } from "@/components/ui/Bits";
import { CategoryIcon } from "@/components/ui/Category";
import { PlaceCard } from "@/components/places/PlaceCard";
import { PlaceDetail } from "@/components/places/PlaceDetail";
import { PostCard } from "@/components/feed/PostCard";
import { PostDetailModal } from "@/components/feed/PostDetailModal";
import { RouteCard } from "@/components/routes/RouteCard";
import { EventCard } from "@/components/events/EventCard";
import { EventDetailModal } from "@/components/events/EventDetailModal";

const collections = [
  {
    id: "popular",
    label: "Для первого знакомства",
    places: ["place-jambyl-park", "place-history-museum", "place-theatre", "place-coffee-boom"],
  },
  {
    id: "waterfront",
    label: "У воды",
    places: ["place-strelka", "place-embankment", "place-ulba-bridge"],
  },
] as const;
const outingLinks = [
  { to: "/guide?price=0", label: "Бесплатные места", icon: "ticket", color: "green" },
  { to: "/routes?duration=180", label: "Маршруты до 3 часов", icon: "clock", color: "ochre" },
  { to: "/events", label: "Афиша", icon: "calendarDays", color: "blue" },
] as const;
const routeOrder = ["route-morning", "route-culture", "route-evening-light"];

/**
 * Фон иммерсивного баннера: закат над Иртышом с набережной (автор Bok, CC BY 4.0,
 * кредит уже в src/data/credits.ts). Самый атмосферный кадр проекта.
 */
const HERO_IMAGE = "/images/embankment.webp";

export function HomePage() {
  const { events, posts, placeMap, getRoute } = useApp();
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CityEvent | null>(null);
  const [collection, setCollection] = useState<(typeof collections)[number]>(collections[0]);

  const featured = collection.places
    .map((id) => placeMap[id])
    .filter((place): place is Place => Boolean(place));
  const homeRoutes = useMemo(
    () =>
      routeOrder
        .map((id) => getRoute(id))
        .filter((route): route is NonNullable<typeof route> => Boolean(route)),
    [getRoute],
  );
  const [featuredRoute, ...otherRoutes] = homeRoutes;
  const firstStop = placeMap[featuredRoute?.stops[0]?.placeId ?? ""];
  const lastStop = placeMap[featuredRoute?.stops.at(-1)?.placeId ?? ""];
  const homePosts = posts.filter((post) => post.approved || post.demo).slice(0, 2);
  const homeEvents = useMemo(() => [...events].sort(
    (a, b) => Date.parse(a.dateISO) - Date.parse(b.dateISO),
  ).slice(0, 4), [events]);

  return (
    <div className="page-wrap">
      <section className="home-hero grid overflow-hidden rounded-3xl md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div className="flex min-w-0 flex-col justify-center px-5 py-7 sm:px-8 sm:py-10 xl:px-11">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#d7e4d6] sm:text-base">
            <Icon name="location" size={16} />
            {tr("Өскемен, Казахстан")}
          </p>
          <h1 className="home-hero-title">{tr("Открой свой город")}</h1>
          <p className="mt-4 max-w-[30ch] text-base leading-relaxed text-[#e3e9dd] sm:text-xl">
            {tr("Места, события и маршруты Өскемена")}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2 sm:mt-8" data-tour="plan-cta">
            <Link to="/guide" className="home-hero-action inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#fff9ee] px-4 py-2 font-semibold text-[#193a36] transition-colors hover:bg-[#e5efdf]">
              {tr("Смотреть места")}
              <Icon name="chevronRight" size={17} />
            </Link>
            <Link to="/plan" className="home-hero-action inline-flex min-h-12 items-center rounded-xl border border-[#b2c2b2] px-4 py-2 font-semibold transition-colors hover:bg-white/10">
              {tr("Куда сходить?")}
            </Link>
          </div>
        </div>

        <Link
          to="/guide?place=place-embankment"
          aria-label={tr("Открыть карточку набережной")}
          className="home-photo-link group relative block aspect-[16/10] overflow-hidden bg-[#254943] md:aspect-auto md:min-h-[360px] xl:min-h-[440px]"
        >
          <picture>
            <source media="(max-width: 639px)" srcSet="/images/embankment-mobile.webp" />
            <img
              src={HERO_IMAGE}
              alt=""
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover object-[50%_58%] motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.025]"
            />
          </picture>
          <span className="absolute inset-x-4 bottom-4 z-10 flex items-center justify-between gap-3 text-base font-semibold sm:inset-x-6 sm:bottom-5">
            <span className="inline-flex items-center gap-2"><Icon name="location" size={17} />{tr("Набережная Иртыша")}</span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/60" aria-hidden="true">
              <Icon name="chevronRight" size={17} />
            </span>
          </span>
        </Link>
      </section>

      <nav aria-label={tr("Быстрый выбор прогулки")} className="mt-4 grid gap-2.5 sm:grid-cols-3 lg:gap-4">
        {outingLinks.map(({ to, label, icon, color }) => (
          <Link key={to} to={to} className="home-outing-link" data-color={color}>
            <span className="home-outing-icon" aria-hidden="true"><Icon name={icon} size={23} /></span>
            <span className="home-outing-label">{tr(label)}</span>
            <Icon name="arrowRight" size={18} className="home-outing-arrow" aria-hidden="true" />
          </Link>
        ))}
      </nav>

      <section className="mt-9 sm:mt-12" aria-labelledby="home-districts">
        <h2 id="home-districts" className="section-title">{tr("Районы города")}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-[1.15fr_1fr_1fr]">
          {featuredDistricts.map(({ slug, name, cover }, index) => (
            <Link
              key={slug}
              to={`/guide?district=${slug}`}
              className={`home-photo-link group relative flex min-h-[122px] min-w-0 items-end overflow-hidden rounded-2xl bg-[#193a36] p-3 text-white sm:min-h-[172px] sm:p-5 md:min-h-[208px] ${index === 0 ? "col-span-2 md:col-span-1" : ""}`}
            >
              <img src={cover} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform motion-safe:group-hover:scale-[1.035]" />
              <span className="relative z-10 flex w-full items-end justify-between gap-2">
                <span className="font-display text-[clamp(1rem,2.35vw,1.6rem)] font-semibold leading-tight">{tr(name)}</span>
                <Icon name="chevronRight" size={18} className="shrink-0" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {featuredRoute ? (
        <section className="mt-10 sm:mt-14">
          <SectionHeading title={tr("Готовые маршруты")} action={{ label: tr("Все маршруты"), to: "/routes" }} />
          <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <Link
              to={`/routes/${featuredRoute.id}`}
              className="home-photo-link group relative flex min-h-[232px] flex-col justify-end overflow-hidden rounded-2xl bg-[#193a36] p-5 text-white sm:p-7"
            >
              <img src={featuredRoute.cover === "/images/jambyl-park.webp" ? "/images/jambyl-park-home.webp" : featuredRoute.cover} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform motion-safe:group-hover:scale-[1.025]" />
              <div className="relative z-10">
                {featuredRoute.demo ? <p className="mb-2 text-sm font-semibold text-[#e3e9dd]">{tr("Пример прогулки")}</p> : null}
                <h3 className="font-display text-2xl font-semibold sm:text-3xl">{featuredRoute.title}</h3>
                {firstStop && lastStop && firstStop.id !== lastStop.id && (
                  <p className="mt-3 flex max-w-lg items-center gap-2.5 text-sm font-medium leading-snug text-[#f3f2e9] sm:text-base">
                    <span>{firstStop.name}</span>
                    <Icon name="arrowRight" size={15} className="shrink-0" aria-hidden="true" />
                    <span>{lastStop.name}</span>
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5"><Icon name="clock" size={16} />{durationLabel(featuredRoute.durationMin)}</span>
                  <span>{pluralizeStops(featuredRoute.stops.length)}</span>
                  <Icon name="chevronRight" size={20} className="ml-auto shrink-0" />
                </div>
              </div>
            </Link>
            <div className="grid content-center gap-3">
              {otherRoutes.map((route) => <RouteCard key={route.id} route={route} variant="compact" />)}
            </div>
          </div>
        </section>
      ) : null}

      <section className="mt-10 sm:mt-14">
        <SectionHeading
          title={tr("Подборки мест")}
          action={{ label: tr("Все места"), to: "/guide" }}
        />
        <nav aria-label={tr("Категории")} className="mt-4 flex flex-wrap gap-2">
          {categories.map((category) => (
            <Link key={category.id} to={`/guide?category=${category.id}`} className="chip min-h-11 border-line">
              <CategoryIcon category={category.id} size={17} />
              {category.shortLabel}
            </Link>
          ))}
        </nav>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={tr("Подборки мест")}>
          {collections.map((item) => (
            <button key={item.id} type="button" className={`chip min-h-11 ${item === collection ? "chip-active" : ""}`}
              onClick={() => setCollection(item)} aria-pressed={item === collection}>
              {tr(item.label)}
            </button>
          ))}
        </div>
        <div key={collection.id} className="place-grid home-place-grid no-scrollbar -mx-4 mt-4 snap-x snap-mandatory overflow-x-auto px-4 pb-2 sm:mx-0 sm:overflow-visible sm:px-0">
          {featured.map((place) => (
            <div key={place.id} className="min-w-0 snap-start scroll-ml-4">
              <PlaceCard place={place} onOpen={setSelectedPlace} />
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 sm:mt-14">
        <SectionHeading
          title={tr("Афиша города")}
          description={homeEvents.length > 0 && homeEvents.every((event) => event.demo) ? tr("Примеры событий") : undefined}
          action={{ label: tr("Вся афиша"), to: "/events" }}
        />
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {homeEvents.map((event) => <EventCard key={event.id} event={event} onOpen={setSelectedEvent} variant="row" />)}
        </div>
      </section>

      <section className="mt-10 sm:mt-14">
        <SectionHeading
          title={tr("Из ленты")}
          action={{ label: tr("Вся лента"), to: "/feed" }}
        />
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {homePosts.map((post) => <PostCard key={post.id} post={post} onOpen={setSelectedPost} />)}
        </div>
      </section>

      <PlaceDetail place={selectedPlace} onClose={() => setSelectedPlace(null)} onSelectPlace={setSelectedPlace} />
      <PostDetailModal post={selectedPost} onClose={() => setSelectedPost(null)} />
      <EventDetailModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </div>
  );
}

