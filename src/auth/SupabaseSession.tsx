import { useEffect } from "react";
import { useApp } from "@/context/AppContext";
import {
  buildAppUserFromAuthUser,
  onSupabaseAuthChange,
  supabaseConfigured,
  type AuthSubscription,
} from "@/lib/supabase";

export function SupabaseSessionSync() {
  const { setSupabaseUser } = useApp();

  useEffect(() => {
    if (!supabaseConfigured) return;
    let cancelled = false;
    let subscription: AuthSubscription | null = null;

    // Supabase выдаёт INITIAL_SESSION сразу после регистрации обработчика.
    void onSupabaseAuthChange((user) => {
      if (!cancelled) setSupabaseUser(user ? buildAppUserFromAuthUser(user) : null);
    }).then((next) => {
      if (cancelled) next?.unsubscribe();
      else subscription = next;
    }).catch(() => {
      // Локальная сессия остаётся доступной при сбое загрузки Supabase.
    });

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, [setSupabaseUser]);

  return null;
}
