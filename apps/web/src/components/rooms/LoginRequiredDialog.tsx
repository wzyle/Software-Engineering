import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

/** Shown when a guest tries to save or report a room. Auth is not part of this build, so buttons just close. */
export function LoginRequiredDialog({
  open,
  onClose,
  onProceed = onClose,
  title = "Đăng nhập để lưu phòng",
  message = "Lưu phòng để xem lại và so sánh sau. Bạn cần có tài khoản Homie.",
}: {
  open: boolean;
  /** The guest gives up. */
  onClose: () => void;
  /** The guest goes on to sign up or log in. */
  onProceed?: () => void;
  title?: string;
  message?: string;
}) {
  return (
    <Dialog
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onProceed}>
            Đăng ký
          </Button>
          <Button variant="primary" onClick={onProceed}>
            Đăng nhập
          </Button>
        </>
      }
    >
      <p>{message}</p>
    </Dialog>
  );
}
