import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { placeService } from "@/services";
import styles from "./DestinationDialog.module.css";

interface DestinationDialogProps {
  open: boolean;
  /** Prefilled value when the dialog opens. */
  initialValue?: string;
  title?: string;
  /** Short sentence under the title. */
  description?: string;
  label?: string;
  placeholder?: string;
  onClose: () => void;
  onConfirm: (placeName: string) => void;
}

export function DestinationDialog(props: DestinationDialogProps) {
  // Remount the form each time the dialog opens so the input starts fresh.
  return props.open ? <DestinationDialogContent {...props} /> : null;
}

function DestinationDialogContent({
  initialValue = "",
  title = "Đặt điểm đến",
  description,
  label = "Nơi đi học hoặc đi làm",
  placeholder = "Tên trường, công ty hoặc địa chỉ",
  onClose,
  onConfirm,
}: DestinationDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState("");

  const submit = () => {
    if (!value.trim()) {
      setError("Nhập tên địa điểm hoặc địa chỉ.");
      return;
    }
    const place = placeService.findPlace(value);
    if (!place) {
      setError("Chưa tìm thấy địa điểm. Chọn một gợi ý bên dưới.");
      return;
    }
    onConfirm(place.n);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  const choose = (name: string) => {
    setValue(name);
    setError("");
  };

  return (
    <Dialog
      open
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="primary" onClick={submit}>
            Xác nhận
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        {description && <p className="text-small muted">{description}</p>}
        <Input
          label={label}
          iconLeft="location_on"
          placeholder={placeholder}
          value={value}
          error={error || undefined}
          onChange={(event) => {
            setValue(event.target.value);
            setError("");
          }}
        />
        <div className={styles.suggestions}>
          {placeService.listPlaces().map((place) => (
            <Chip
              key={place.n}
              label={place.n}
              selected={value === place.n}
              onClick={() => choose(place.n)}
            />
          ))}
        </div>
      </form>
    </Dialog>
  );
}
