import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { findDestination, suggestPlaces } from "@/services/searchApi";
import type { Place } from "@/types/room";
import styles from "./DestinationDialog.module.css";

interface DestinationDialogProps {
  open: boolean;
  initialValue?: string;
  title?: string;
  description?: string;
  label?: string;
  placeholder?: string;
  onClose: () => void;
  onConfirm: (name: string) => void;
}

export function DestinationDialog(props: DestinationDialogProps) {
  return props.open ? <DestinationForm {...props} /> : null;
}

function DestinationForm({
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
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const query = value.trim();
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void suggestPlaces(query, controller.signal).then(
        (places) => {
          if (!controller.signal.aborted) setSuggestions(places);
        },
        () => {
          if (!controller.signal.aborted) setSuggestions([]);
        },
      );
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  const submit = async () => {
    const query = value.trim();
    if (submitting) return;
    if (!query) {
      setError("Nhập tên địa điểm hoặc địa chỉ.");
      return;
    }
    setSubmitting(true);
    try {
      const place = suggestions.find(({ n }) => n === query) ?? (await findDestination(query));
      if (!place) {
        setError("Chưa tìm thấy địa điểm. Thử nhập tên khác.");
        return;
      }
      onConfirm(place.n);
    } catch {
      setError("Chưa tải được địa điểm. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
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
          <Button variant="primary" onClick={() => void submit()} disabled={submitting}>
            {submitting ? "Đang tìm…" : "Xác nhận"}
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
            setSuggestions([]);
            setError("");
          }}
        />
        <div className={styles.suggestions}>
          {suggestions.map((place) => (
            <Chip
              key={place.n}
              label={place.n}
              selected={value === place.n}
              onClick={() => {
                setValue(place.n);
                setError("");
              }}
            />
          ))}
        </div>
      </form>
    </Dialog>
  );
}
