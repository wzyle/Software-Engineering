import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

/** Shown when a guest tries to save a room. Auth is not part of this build, so buttons just close. */
export function LoginRequiredDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      title="Đăng nhập để lưu phòng"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Đăng ký
          </Button>
          <Button variant="primary" onClick={onClose}>
            Đăng nhập
          </Button>
        </>
      }
    >
      <p>Lưu phòng để xem lại và so sánh sau. Bạn cần có tài khoản Homie.</p>
    </Dialog>
  );
}
