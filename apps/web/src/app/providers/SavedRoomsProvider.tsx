import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { LoginRequiredDialog } from "@/components/rooms/LoginRequiredDialog";
import { SavedRoomsContext, type SavedRoomDto } from "@/hooks/useSavedRooms";
import { useToast } from "@/hooks/useToast";
import { ApiError, listSavedRooms, removeSavedRoom, saveRoom } from "@/services/searchApi";

interface Loaded {
  token: string;
  items: readonly SavedRoomDto[] | null;
  failed: boolean;
}

/** `token` is the access token of the signed-in Room Seeker, null for a guest (HM-47 gives it). */
export function SavedRoomsProvider({
  token,
  children,
}: {
  token: string | null;
  children: ReactNode;
}) {
  const { notify } = useToast();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [askingLogin, setAskingLogin] = useState(false);
  const pending = useRef<string | null>(null);
  const inFlight = useRef(new Set<string>());
  const latest = useRef(0);
  // The session of the last render: responses of an earlier one are dropped.
  const active = useRef<string | null>(null);

  // A list loaded with another session is never shown.
  const current = token && loaded?.token === token ? loaded : null;
  const items = current?.items ?? null;

  const load = useCallback((session: string) => {
    const request = ++latest.current;
    listSavedRooms(session).then(
      (result) => {
        if (request === latest.current && active.current === session)
          setLoaded({ token: session, items: result.items, failed: false });
      },
      () => {
        if (request === latest.current && active.current === session)
          setLoaded({ token: session, items: null, failed: true });
      },
    );
  }, []);

  const change = useCallback(
    async (session: string, roomId: string, remove: boolean) => {
      const key = `${session}:${roomId}`;
      if (inFlight.current.has(key)) return;
      inFlight.current.add(key);
      try {
        await (remove ? removeSavedRoom : saveRoom)(session, roomId);
        if (active.current !== session) return;
        notify(remove ? "Đã bỏ lưu phòng" : "Đã lưu phòng");
        load(session);
      } catch (error) {
        if (active.current !== session) return;
        notify(
          error instanceof ApiError && (error.status === 404 || error.status === 410)
            ? "Phòng này không còn trống."
            : "Chưa cập nhật được phòng đã lưu. Thử lại nhé.",
        );
      } finally {
        inFlight.current.delete(key);
      }
    },
    [load, notify],
  );

  // Must stay above the effect that loads for a new session.
  useEffect(() => {
    active.current = token;
  }, [token]);

  useEffect(() => {
    if (!token) return;
    load(token);
    const roomId = pending.current;
    pending.current = null;
    if (roomId) void change(token, roomId, false);
  }, [token, load, change]);

  const reload = useCallback(() => {
    if (token) load(token);
  }, [token, load]);

  const isSaved = (roomId: string) => items?.some((item) => item.roomId === roomId) ?? false;

  return (
    <SavedRoomsContext.Provider
      value={{
        signedIn: token !== null,
        items,
        failed: current?.failed ?? false,
        reload,
        isSaved,
        toggle: (roomId) => {
          if (token) void change(token, roomId, isSaved(roomId));
          else {
            pending.current = roomId;
            setAskingLogin(true);
          }
        },
        askLogin: () => setAskingLogin(true),
      }}
    >
      {children}
      <LoginRequiredDialog
        open={askingLogin && !token}
        // The pending room stays until a session arrives or the guest closes the prompt.
        onProceed={() => setAskingLogin(false)}
        onClose={() => {
          pending.current = null;
          setAskingLogin(false);
        }}
      />
    </SavedRoomsContext.Provider>
  );
}
