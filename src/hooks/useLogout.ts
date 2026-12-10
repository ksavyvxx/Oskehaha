import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { useToast } from "@/context/ToastContext";
import { tr } from "@/i18n/runtime";

export function useLogout() {
  const { logout } = useApp();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const pending = useRef(false);

  async function signOut(onSuccess: () => void) {
    if (pending.current) return;
    pending.current = true;
    setIsSigningOut(true);
    try {
      const result = await logout();
      if (result !== "failed") {
        onSuccess();
        navigate("/auth", { replace: true });
        toast({
          title: tr("Вы вышли из профиля"),
          description: result === "local-only" ? tr("Сервер не подтвердил завершение сессии.") : undefined,
          variant: "info",
        });
      } else {
        toast({ title: tr("Не удалось выйти из аккаунта. Попробуйте ещё раз."), variant: "error" });
      }
    } finally {
      pending.current = false;
      setIsSigningOut(false);
    }
  }

  return { signOut, isSigningOut };
}
