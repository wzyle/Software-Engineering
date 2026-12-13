import { useState, type FormEvent } from "react";
import { LoginRequiredDialog } from "@/components/rooms/LoginRequiredDialog";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useSavedRooms } from "@/hooks/useSavedRooms";
import { useToast } from "@/hooks/useToast";
import { ApiError, reportRoom } from "@/services/searchApi";
import styles from "./ReportListing.module.css";

const CATEGORIES = ["Thông tin sai", "Phòng đã cho thuê", "Lừa đảo", "Khác"];

const MESSAGES: Record<number, string> = {
  404: "Tin này không còn trống.",
  409: "Bạn đã báo cáo tin này rồi.",
  410: "Tin này không còn trống.",
  429: "Bạn đã đạt giới hạn báo cáo. Thử lại sau.",
};

/** A guest sees the login prompt; the form takes its place once a session arrives. */
export function ReportListing({ roomId, onClose }: { roomId: string; onClose: () => void }) {
  const { token } = useSavedRooms();
  const { notify } = useToast();
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!token)
    return (
      <LoginRequiredDialog
        open
        title="Đăng nhập để báo cáo"
        message="Bạn cần có tài khoản Homie để báo cáo tin đăng."
        onClose={onClose}
      />
    );

  async function submit(event: FormEvent, session: string) {
    event.preventDefault();
    if (!category) return setError("Chọn một lý do.");
    setBusy(true);
    try {
      await reportRoom(session, roomId, note.trim() ? `${category}: ${note.trim()}` : category);
      notify("Đã gửi báo cáo. Cảm ơn bạn.");
      onClose();
    } catch (failure) {
      setError(
        (failure instanceof ApiError && MESSAGES[failure.status ?? 0]) ||
          "Chưa gửi được báo cáo. Thử lại nhé.",
      );
      setBusy(false);
    }
  }

  return (
    <Dialog open title="Báo cáo tin đăng" onClose={onClose}>
      <form className={styles.form} onSubmit={(event) => void submit(event, token)}>
        <fieldset className={styles.choices}>
          <legend>Lý do</legend>
          {CATEGORIES.map((name) => (
            <label key={name} className={styles.choice}>
              <input
                type="radio"
                name="category"
                checked={category === name}
                onChange={() => {
                  setCategory(name);
                  setError("");
                }}
              />
              {name}
            </label>
          ))}
        </fieldset>
        <label className={styles.note}>
          Ghi chú (không bắt buộc)
          <textarea
            rows={3}
            maxLength={400}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Đang gửi…" : "Gửi báo cáo"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
