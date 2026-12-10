import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { Input } from "@/components/ui/Field";
import { tr } from "@/i18n/runtime";

type SearchFieldProps = Omit<ComponentPropsWithoutRef<typeof Input>, "type" | "placeholder" | "leadingIcon" | "aria-label"> & {
  "aria-label": string;
};

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { className, trailing, ...props },
  ref,
) {
  return (
    <Input
      {...props}
      ref={ref}
      type="text"
      inputMode="search"
      enterKeyHint="search"
      autoComplete="off"
      placeholder={tr("Поиск…")}
      leadingIcon="search"
      trailing={trailing}
      className={className ? `search-control ${className}` : "search-control"}
    />
  );
});
