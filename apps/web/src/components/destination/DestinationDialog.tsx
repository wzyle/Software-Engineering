import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { usePlaceHistory } from "@/hooks/useStores";
import { errorMessage } from "@/lib/apiError";
import { findPlace } from "@/lib/findPlace";
import { placeHistoryStore, rememberPlace } from "@/services/browserStores";
import { suggestPlaces } from "@/services/searchApi";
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
  onConfirm: (place: Place) => void;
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
  /** A suggestion or recent place the user clicked: confirming it needs no new search. */
  const [selected, setSelected] = useState<Place | null>(null);
  const [fromMap, setFromMap] = useState(false);
  const recent = usePlaceHistory();

  useEffect(() => {
    const query = value.trim();
    // A clicked place keeps the list on screen. Typing searches the catalogue only.
    if (query.length < 2 || value === selected?.n) return;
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
  }, [value, selected]);

  const confirm = (place: Place) => {
    rememberPlace(place);
    onConfirm(place);
  };

  const choose = (place: Place) => {
    setSelected(place);
    setValue(place.n);
    setError("");
  };

  const submit = async () => {
    const query = value.trim();
    if (submitting) return;
    if (!query) {
      setError("Nhập tên địa điểm hoặc địa chỉ.");
      return;
    }
    if (selected && selected.n === value) {
      confirm(selected);
      return;
    }
    setSubmitting(true);
    try {
      const { place, suggestions: found } = await findPlace(query, suggestPlaces);
      if (place) confirm(place);
      else if (found.length === 0) setError("Chưa tìm thấy địa điểm. Thử nhập tên khác.");
      else {
        // Several places match: the user chooses, the first one is never assumed.
        setSuggestions(found);
        setFromMap(true);
        setError("Có nhiều địa điểm khớp. Hãy chọn một địa điểm bên dưới.");
      }
    } catch (failure) {
      setError(errorMessage(failure, "Chưa tải được địa điểm. Vui lòng thử lại."));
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
            setSelected(null);
            setSuggestions([]);
            setFromMap(false);
            setError("");
          }}
        />
        <div className={styles.suggestions}>
          {suggestions.map((place) => (
            <Chip
              key={place.n}
              label={place.n}
              selected={value === place.n}
              onClick={() => choose(place)}
            />
          ))}
        </div>
        {selected && <p className="text-caption muted">{selected.a}</p>}
        {!value.trim() && recent.length > 0 && (
          <div role="group" aria-label="Đã chọn gần đây" className={styles.suggestions}>
            <span className={`text-caption muted ${styles.wide}`}>Đã chọn gần đây</span>
            {recent.map((place) => (
              <Chip key={place.n} label={place.n} icon="history" onClick={() => choose(place)} />
            ))}
            <Button variant="secondary" iconLeft="delete" onClick={() => placeHistoryStore.set([])}>
              Xóa lịch sử
            </Button>
          </div>
        )}
        {!selected && !fromMap && value.trim().length >= 2 && suggestions.length === 0 && (
          <p className="text-caption muted">Bấm Xác nhận hoặc Enter để tìm trên bản đồ.</p>
        )}
        {fromMap && (
          <p className="text-caption muted">
            Kết quả tìm trên bản đồ: ©{" "}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              OpenStreetMap
            </a>{" "}
            contributors
          </p>
        )}
      </form>
    </Dialog>
  );
}
