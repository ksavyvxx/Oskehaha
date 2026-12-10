import { categoryMap } from "@/data/categories";
import { CategoryIcon } from "@/components/ui/Category";
import { cn } from "@/lib/utils";
import type { Place } from "@/types";

interface PlaceMetaProps {
  place: Place;
  location?: string;
  className?: string;
}

export function PlaceMeta({ place, location = place.district, className }: PlaceMetaProps) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2 text-meta text-muted", className)}>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sunken px-2 py-0.5 font-medium text-fg">
        <CategoryIcon category={place.category} size={13} />
        {categoryMap[place.category].shortLabel}
      </span>
      {location ? <span className="min-w-0 truncate">{location}</span> : null}
    </span>
  );
}
