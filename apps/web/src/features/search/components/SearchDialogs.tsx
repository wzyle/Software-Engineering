import { LoginRequiredDialog } from "@/components/rooms/LoginRequiredDialog";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

export type SearchDialogKind = "max" | "login" | null;

interface SearchDialogsProps {
  open: SearchDialogKind;
  onClose: () => void;
}

export function SearchDialogs({ open, onClose }: SearchDialogsProps) {
  return (
    <>
      <Dialog
        open={open === "max"}
        title="Chỉ so sánh tối đa 4 phòng"
        onClose={onClose}
        footer={
          <Button variant="primary" onClick={onClose}>
            Đã hiểu
          </Button>
        }
      >
        <p>Bạn đã chọn đủ 4 phòng. Bỏ chọn một phòng trong thanh so sánh để thêm phòng này.</p>
      </Dialog>
      <LoginRequiredDialog open={open === "login"} onClose={onClose} />
    </>
  );
}
