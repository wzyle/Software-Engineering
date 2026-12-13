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

  // A list loaded with another session is never shown.
  const current = token && loaded?.token === token ? loaded : null;
  const items = current?.items ?? null;

  const load = useCallback((session: string) => {
    const request = ++latest.current;
    listSavedRooms(session).then(
      (result) => {
        if (request === latest.current)
          setLoaded({ token: session, items: result.items, failed: false });
      },
      () => {
        if (request === latest.current) setLoaded({ token: session, items: null, failed: true });
      },
    );
  }, []);

  const change = useCallback(
    async (session: string, roomId: string, remove: boolean) => {
      if (inFlight.current.has(roomId)) return;
      inFlight.current.add(roomId);
      try {
        await (remove ? removeSavedRoom : saveRoom)(session, roomId);
        notify(remove ? "Đã bỏ lưu phòng" : "Đã lưu phòng");
        load(session);
      } catch (error) {
        notify(
          error instanceof ApiError && (error.status === 404 || error.status === 410)
            ? "Phòng này không còn trống."
            : "Chưa cập nhật được phòng đã lưu. Thử lại nhé.",
        );
      } finally {
        inFlight.current.delete(roomId);
      }
    },
    [load, notify],
  );

  useEffect(() => {
    if (!token) return;
    load(token);
    const roomId = pending.current;
    pending.current = null;
    if (roomId) void change(token, roomId, false);
  }, [token, load, change]);

  const isSaved = (roomId: string) => items?.some((item) => item.roomId === roomId) ?? false;

  return (
    <SavedRoomsContext.Provider
      value={{
        signedIn: token !== null,
        items,
        failed: current?.failed ?? false,
        reload: () => token && load(token),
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
        onClose={() => {
          pending.current = null;
          setAskingLogin(false);
        }}
      />
    </SavedRoomsContext.Provider>
  );
}
