import { SavedRoomsContext } from "@/hooks/useSavedRooms";
import { useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import type { Session } from "../../../../api/src/modules/auth/auth.service";
import { useToast } from "@/hooks/useToast";
import { ApiError, apiRequest } from "@/services/searchApi";
import { AccountDialog } from "./AccountDialog";
import { readSession, writeSession } from "./browserSession";
import {
  AccountContext,
  type AccountView,
  type PasswordChange,
  type SavedItem,
} from "./useAccount";

const savedPath = "/me/saved-rooms";

export function AccountProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { notify } = useToast();
  const [view, setView] = useState<AccountView | null>(null);
  const [session, setSession] = useState(readSession);
  const [notice, setNotice] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [items, setItems] = useState<SavedItem[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Ignore late replies from a previous session.
  const current = useRef(session);
  const saving = useRef(new Set<string>());

  function reset(next: Session | null) {
    current.current = next;
    writeSession(next);
    setSession(next);
    setItems(null);
    setNotice("");
    setLoadFailed(false);
    setPendingId(null);
    setView(null);
    saving.current = new Set();
  }

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(
      () => {
        if (current.current === session) {
          reset(null);
          notify("Phiên đã hết hạn. Vui lòng đăng nhập lại.");
        }
      },
      Math.max(0, Date.parse(session.expiresAt) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [session, notify]);

  const authorized = useCallback(async function authorized<T>(
    active: Session,
    path: string,
    method = "GET",
    body?: unknown,
    signal?: AbortSignal,
  ) {
    try {
      return await apiRequest<T>(path, method, body, signal, active.accessToken);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && current.current === active) {
        reset(null);
        setView("login");
        setNotice("Phiên đã hết hạn. Vui lòng đăng nhập lại.");
      }
      throw error;
    }
  }, []);

  const requestNumber = useRef(0);
  const loadSaved = useCallback(
    async (active: Session) => {
      const number = ++requestNumber.current;
      setLoadFailed(false);
      try {
        const result = await authorized<{ items: SavedItem[] }>(active, savedPath);
        if (current.current === active && number === requestNumber.current) setItems(result.items);
      } catch {
        if (current.current === active && number === requestNumber.current) setLoadFailed(true);
      }
    },
    [authorized],
  );
  const reload = useCallback(() => {
    if (session?.user.role === "ROOM_SEEKER") void loadSaved(session);
  }, [session, loadSaved]);
  const loadRestoredAccount = useEffectEvent(() => {
    const active = current.current;
    if (active?.user.role === "ROOM_SEEKER" && pathname !== ROUTES.saved) void loadSaved(active);
  });
  useEffect(() => {
    loadRestoredAccount();
  }, []);

  async function save(active: Session, id: string, remove: boolean) {
    if (active.user.role !== "ROOM_SEEKER") {
      notify("Chỉ tài khoản tìm phòng mới có thể lưu phòng.");
      return;
    }
    const inFlight = saving.current;
    if (inFlight.has(id)) return;
    inFlight.add(id);
    try {
      await authorized(active, savedPath + "/" + encodeURIComponent(id), remove ? "DELETE" : "PUT");
      if (current.current !== active) return;
      notify(remove ? "Đã bỏ lưu phòng" : "Đã lưu phòng");
      await loadSaved(active);
    } catch (error) {
      if (current.current === active) {
        notify(
          error instanceof ApiError && [404, 410].includes(error.status)
            ? "Phòng này không còn trống."
            : "Chưa cập nhật được phòng đã lưu. Thử lại nhé.",
        );
        if (!items) await loadSaved(active);
      }
    } finally {
      inFlight.delete(id);
    }
  }

  const isSaved = (id: string) => items?.some((item) => item.roomId === id) ?? false;
  function toggleSave(id: string) {
    if (!session) {
      setPendingId(id);
      setView("login");
    } else if (session.user.role === "ROOM_SEEKER" && (!items || loadFailed)) {
      void loadSaved(session);
      notify("Đang cập nhật danh sách. Vui lòng thử lại.");
    } else void save(session, id, isSaved(id));
  }

  async function submit(fields: Record<string, string>) {
    if (busy || !view) return;
    setBusy(true);
    try {
      const next = await apiRequest<Session>("/auth/" + view, "POST", fields);
      reset(next);
      if (pendingId) void save(next, pendingId, false);
      else {
        notify(view === "register" ? "Đã tạo tài khoản" : "Đã đăng nhập");
        if (next.user.role === "ROOM_SEEKER" && pathname !== ROUTES.saved) void loadSaved(next);
      }
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (!session || busy) return;
    setBusy(true);
    try {
      await authorized(session, "/auth/logout", "POST");
      if (current.current !== session) return;
      reset(null);
      navigate(ROUTES.home, { replace: true });
      notify("Đã đăng xuất");
    } catch {
      if (current.current === session) notify("Chưa đăng xuất được. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(input: PasswordChange) {
    if (!session || busy) return;
    setBusy(true);
    try {
      await authorized(session, "/auth/password", "PATCH", input);
      if (current.current !== session) return;
      reset(null);
      navigate(ROUTES.home, { replace: true });
      setView("login");
      setNotice("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountContext.Provider
      value={{
        user: session?.user ?? null,
        open: setView,
        expire: (token: string) => {
          if (current.current?.accessToken !== token) return;
          reset(null);
          setView("login");
          setNotice("Phiên đã hết hạn. Vui lòng đăng nhập lại.");
        },
        isSaved,
        toggleSave,
        busy,
        logout,
        changePassword,
        token: session?.accessToken ?? null,
      }}
    >
      <SavedRoomsContext.Provider
        value={{
          token: session?.user.role === "ROOM_SEEKER" ? session.accessToken : null,
          items,
          failed: loadFailed,
          reload,
          isSaved,
          toggle: toggleSave,
          askLogin: () => setView("login"),
        }}
      >
        {children}
      </SavedRoomsContext.Provider>
      {view && (
        <AccountDialog
          key={view}
          view={view}
          notice={notice}
          pending={!!pendingId}
          busy={busy}
          submit={submit}
          switchTo={(next) => {
            setNotice("");
            setView(next);
          }}
          close={() => {
            if (!busy) {
              setNotice("");
              setPendingId(null);
              setView(null);
            }
          }}
        />
      )}
    </AccountContext.Provider>
  );
}
