import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { tr } from "@/i18n/runtime";
import { useApp } from "@/context/AppContext";

interface LogoProps {
  compact?: boolean;
  className?: string;
  linkTo?: string;
}

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <img
      src="/logo-mark.png"
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={cn("shrink-0 rounded-[10px] object-cover", className)}
      style={{ width: size, height: size }}
    />
  );
}

export function Logo({ compact = false, className, linkTo = "/" }: LogoProps) {
  const { siteSettings } = useApp();
  const title = siteSettings.siteTitle.trim() || "Oskemen Culture";
  return (
    <Link
      to={linkTo}
      className={cn("inline-flex min-w-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent", className)}
      aria-label={title === "Oskemen Culture" ? tr("Oskemen Culture — на главную") : title}
    >
      <LogoMark size={32} />
      {!compact ? (
        <span className="truncate text-[15px] font-semibold leading-none tracking-[-0.01em] text-fg">
          {title === "Oskemen Culture" ? <>Oskemen <span className="font-medium text-muted">Culture</span></> : title}
        </span>
      ) : null}
    </Link>
  );
}
