import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { tr } from "@/i18n/runtime";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { MobileNav } from "@/components/layout/MobileNav";
import { SearchOverlay } from "@/components/layout/SearchOverlay";
import { DraftBar } from "@/components/layout/DraftBar";
import { Footer } from "@/components/layout/Footer";
import { VoiceSearchModal } from "@/components/search/VoiceSearch";
import { useApp } from "@/context/AppContext";
import { EmptyState } from "@/components/ui/Bits";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";

const AIChat = lazy(() => import("@/components/AIChat").then((module) => ({ default: module.AIChat })));
const aiEnabled = import.meta.env.DEV && Boolean(import.meta.env.VITE_GROQ_API_KEY?.trim());

export function AppShell() {
  const { siteSettings, isAdmin } = useApp();
  const maintenance = siteSettings.maintenanceMode && !isAdmin;
  const [searchMode, setSearchMode] = useState<"text" | "voice" | null>(null);
  const location = useLocation();
  const openSearch = useCallback(() => setSearchMode("text"), []);
  const openVoice = useCallback(() => setSearchMode("voice"), []);
  const closeSearch = useCallback(() => setSearchMode(null), []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  useEffect(() => {
    if (maintenance) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openSearch, maintenance]);

  if (maintenance) {
    return (
      <main className="page-wrap">
        <Logo />
        <div className="mt-6">
          <EmptyState icon="info" title={tr("Сайт временно на обслуживании")}
            action={<ButtonLink to="/auth" variant="secondary">{tr("Войти в аккаунт")}</ButtonLink>} />
        </div>
      </main>
    );
  }

  return (
    <div className="app-shell min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-fg focus:shadow-raised"
      >
        {tr("Перейти к содержимому")}
      </a>
      <Sidebar />
      <div className="app-safe-x lg:pl-60">
        <Topbar onSearch={openSearch} onVoice={openVoice} />
        <main id="main" tabIndex={-1} className="min-h-[calc(100svh-56px)] outline-none lg:min-h-[calc(100svh-64px)]">
          <div key={location.pathname}>
            <Outlet />
          </div>
        </main>
        <Footer />
      </div>
      <MobileNav />
      <DraftBar />
      <SearchOverlay open={searchMode === "text"} onClose={closeSearch} onVoice={openVoice} />
      <VoiceSearchModal open={searchMode === "voice"} onClose={closeSearch} />
      {/* AI-гид: плавающий чат-виджет доступен со всех страниц приложения (кроме входа) */}
      {aiEnabled ? <Suspense fallback={null}><AIChat /></Suspense> : null}
    </div>
  );
}
