import { lazy, Suspense, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { RoomType } from "../../../../api/src/domain/room";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { ROOM_TYPE_LABELS } from "@/lib/roomDetails";
import {
  EMPTY_LISTING,
  FEE_FIELDS,
  FIELD_SECTION,
  LISTING_AMENITIES,
  LISTING_DISTRICTS,
  MAX_FILE_SIZE,
  MAX_PHOTOS,
  PHOTO_TYPES,
  validateListing,
  withDots,
  type ListingDraft,
  type ListingErrors,
  type ListingFields,
  type ListingPhoto,
} from "./listingDraft";
import {
  clearListingDraft,
  GUEST_DRAFT,
  readListingDraft,
  writeListingDraft,
} from "./listingDraftStore";
import { parseListing } from "./parseListing";
import styles from "./ListingForm.module.css";

type FillableKey = Exclude<keyof ListingDraft, "location">;
/** Fields the quick-fill can set (UI Design 4.9, "Điền nhanh"). */
const FILLABLE: FillableKey[] = [
  "title",
  "price",
  "area",
  "roomType",
  "amenities",
  "rules",
  "address",
  "district",
  "electricity",
  "water",
  "internet",
  "parking",
  "name",
  "phone",
  "zalo",
];
const MONEY_FIELDS = new Set<keyof ListingDraft>(["price", ...FEE_FIELDS]);
const AUTO_HINT = "Đã điền tự động, bạn có thể sửa.";
const SAMPLE_DESCRIPTION =
  "Cho thuê phòng 22m2 có gác, máy lạnh, WC riêng ở 125/4 Tô Hiến Thành, Phường 13, Quận 10. " +
  "Giá 3,8 triệu/tháng. Điện 3.800đ/kWh, nước 100k/người, wifi 100k, giữ xe miễn phí. " +
  "Giờ giấc tự do. Liên hệ chị Lan 0909412128.";
const FEE_INPUTS = [
  ["electricity", "Điện (đ/kWh)", "3.800", undefined],
  ["water", "Nước (đ/người/tháng)", "100.000", undefined],
  ["internet", "Internet (đ/tháng)", "100.000", undefined],
  ["parking", "Giữ xe (đ/tháng)", "0", "Nhập 0 nếu miễn phí."],
] as const;

const ListingPinMap = lazy(async () => ({
  default: (await import("./ListingPinMap")).ListingPinMap,
}));

interface Props {
  initial?: ListingDraft;
  initialPhotos?: ListingPhoto[];
  /** "edit" hides the quick-fill and enables saving only after a change (UI Design 4.10). */
  mode?: "create" | "edit";
  submitLabel: string;
  onSubmit: (input: ListingFields, photos: ListingPhoto[]) => Promise<void>;
  onCancel: () => void;
  submitError?: string;
  needsPin?: boolean;
  /**
   * Create mode only: keeps what is typed as a draft in this browser under this account id
   * ("guest" before sign-in) and reopens it on the next visit. Photos are not kept.
   */
  draftOwner?: string;
}

const isAccount = (owner?: string) => Boolean(owner) && owner !== GUEST_DRAFT;
const savedTime = (at: number) =>
  new Date(at).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });

function PhotoPreview({ photo, index }: { photo: ListingPhoto; index: number }) {
  const file = "file" in photo ? photo.file : null;
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!file || !img.current || typeof URL.createObjectURL !== "function") return;
    const preview = URL.createObjectURL(file);
    img.current.src = preview;
    return () => URL.revokeObjectURL(preview);
  }, [file]);
  return (
    <img ref={img} src={"url" in photo ? photo.url : undefined} alt={`Ảnh phòng ${index + 1}`} />
  );
}

function SectionTitle({ id, number, children }: { id: string; number: number; children: string }) {
  return (
    <div className={styles.sectionHead}>
      <span className={styles.number} aria-hidden="true">
        {number}
      </span>
      <h2 id={id}>{children}</h2>
    </div>
  );
}

export function ListingForm({
  initial = EMPTY_LISTING,
  initialPhotos = [],
  mode = "create",
  submitLabel,
  onSubmit,
  onCancel,
  submitError,
  needsPin,
  draftOwner,
}: Props) {
  const edit = mode === "edit";
  const keepsDraft = !edit && Boolean(draftOwner);
  const id = useId();
  const busy = useRef(false);
  const [stored] = useState(() => (keepsDraft ? readListingDraft(draftOwner!) : null));
  const [draft, setDraft] = useState(stored?.draft ?? initial);
  const [photos, setPhotos] = useState(initialPhotos);
  const [errors, setErrors] = useState<ListingErrors>({});
  const [photoError, setPhotoError] = useState("");
  const [dirty, setDirty] = useState(Boolean(stored));
  const [saving, setSaving] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showMap, setShowMap] = useState(Boolean((stored?.draft ?? initial).location));
  const [description, setDescription] = useState(stored?.description ?? "");
  const [restoredAt, setRestoredAt] = useState(stored?.savedAt ?? null);
  const [owner, setOwner] = useState(draftOwner);
  // Once an account owned the form, signing out never copies its content to the guest draft.
  const [ownedByAccount, setOwnedByAccount] = useState(isAccount(draftOwner));
  const [fromGuest, setFromGuest] = useState(false);
  const [filled, setFilled] = useState("");
  const [auto, setAuto] = useState<ReadonlySet<FillableKey>>(new Set());
  const changed = dirty || (!edit && description.trim() !== "");
  if (keepsDraft && draftOwner !== owner) {
    // Signed in while on the page: move the guest's typing to the account, or open the
    // account's saved draft if nothing was typed yet.
    setOwner(draftOwner);
    // Leaving an account (sign-out or a switch) hides its typing: it stays in that account's
    // saved draft and must never be shown to, or saved for, the next person.
    const left = isAccount(owner);
    if (left) {
      setDraft(initial);
      setDescription("");
      setPhotos(initialPhotos);
      setErrors({});
      setFilled("");
      setAuto(new Set());
      setShowMap(Boolean(initial.location));
      setRestoredAt(null);
      setDirty(false);
      setOwnedByAccount(false);
    }
    if (isAccount(draftOwner)) {
      setOwnedByAccount(true);
      if (owner === GUEST_DRAFT) setFromGuest(true);
      const saved = changed && !left ? null : readListingDraft(draftOwner!);
      if (saved) {
        setDraft(saved.draft);
        setDescription(saved.description);
        setRestoredAt(saved.savedAt);
        setShowMap(Boolean(saved.draft.location));
        setDirty(true);
      }
    }
  }
  const hint = (key: FillableKey, helper?: string) => (auto.has(key) ? AUTO_HINT : helper);
  const errorCount = Object.values(errors).filter(Boolean).length;

  useEffect(() => {
    if (!keepsDraft || !draftOwner || !changed) return;
    if (!isAccount(draftOwner) && ownedByAccount) return;
    writeListingDraft(draftOwner, draft, description);
    if (fromGuest && isAccount(draftOwner)) clearListingDraft(GUEST_DRAFT);
  }, [keepsDraft, draftOwner, changed, ownedByAccount, fromGuest, draft, description]);

  function startOver() {
    if (draftOwner) clearListingDraft(draftOwner);
    setDraft(initial);
    setDescription("");
    setPhotos(initialPhotos);
    setErrors({});
    setPhotoError("");
    setFilled("");
    setAuto(new Set());
    setShowMap(Boolean(initial.location));
    setRestoredAt(null);
    setDirty(false);
  }

  function fillFromDescription() {
    const found = parseListing(description);
    const keys = FILLABLE.filter((key) => found[key] !== undefined);
    setAuto(new Set(keys));
    if (!keys.length) {
      setFilled("Chưa nhận ra thông tin nào. Bạn hãy điền trực tiếp vào các ô bên dưới.");
      return;
    }
    const money = Object.fromEntries(
      [...MONEY_FIELDS]
        .filter((key) => typeof found[key as FillableKey] === "string")
        .map((key) => [key, withDots(found[key as FillableKey] as string) || "0"]),
    );
    setDirty(true);
    setDraft((current) => {
      const moved =
        (found.address !== undefined && found.address !== current.address) ||
        (found.district !== undefined && found.district !== current.district);
      return {
        ...current,
        ...found,
        ...money,
        amenities: [...new Set([...current.amenities, ...(found.amenities ?? [])])],
        ...(moved && { location: null }),
      };
    });
    setErrors({});
    // Each amenity counts as one item, as in the design prototype.
    const count = keys.length + Math.max(0, (found.amenities?.length ?? 0) - 1);
    setFilled(`Đã điền ${count} mục. Kiểm tra lại trước khi đăng.`);
  }

  function update<K extends keyof ListingDraft>(key: K, value: ListingDraft[K]) {
    setDirty(true);
    setAuto((current) => {
      if (!current.has(key as FillableKey)) return current;
      const next = new Set(current);
      next.delete(key as FillableKey);
      return next;
    });
    setErrors((current) => ({ ...current, [key]: undefined }));
    setDraft((current) => ({
      ...current,
      [key]: value,
      ...((key === "address" || key === "district") &&
        value !== current[key] && { location: null }),
    }));
  }

  function addPhotos(files: FileList | readonly File[]) {
    const all = Array.from(files);
    const valid = all.filter(
      (file) => PHOTO_TYPES.includes(file.type) && file.size > 0 && file.size <= MAX_FILE_SIZE,
    );
    const room = MAX_PHOTOS - photos.length;
    const added = valid.slice(0, room);
    setPhotoError(
      valid.length !== all.length
        ? "Ảnh phải là JPG, PNG hoặc WebP, tối đa 5 MiB mỗi ảnh."
        : valid.length > room
          ? `Tối đa ${MAX_PHOTOS} ảnh mỗi tin.`
          : "",
    );
    if (!added.length) return;
    setDirty(true);
    setPhotos((current) => [...current, ...added.map((file) => ({ file }))]);
    setErrors((current) => ({ ...current, photos: undefined }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const { errors: nextErrors, fields } = validateListing(draft, photos);
    setErrors(nextErrors);
    if (!fields) {
      const first = (Object.keys(nextErrors) as (keyof ListingErrors)[]).sort(
        (a, b) => FIELD_SECTION[a] - FIELD_SECTION[b],
      )[0];
      if (first) document.getElementById(`${id}-s${FIELD_SECTION[first]}`)?.scrollIntoView?.();
      return;
    }
    busy.current = true;
    setSaving(true);
    try {
      await onSubmit(fields, photos);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const errorAtPin = needsPin && !draft.location;
  const districts = [...new Set([...LISTING_DISTRICTS, initial.district].filter(Boolean))];

  return (
    <>
      <form
        data-test="listing-form"
        noValidate
        onSubmit={(event) => void submit(event)}
        aria-busy={saving}
      >
        <fieldset disabled={saving} className={styles.form}>
          {keepsDraft && restoredAt !== null && (
            <div className={styles.restored} role="status">
              <p className="text-small">
                <Icon name="history" color="var(--color-accent)" /> Đã mở lại bản nháp lưu lúc{" "}
                {savedTime(restoredAt)}. Ảnh không được lưu trong bản nháp, bạn vui lòng chọn lại
                ảnh.
              </p>
              <Button variant="tertiary" onClick={startOver}>
                Xóa nháp, nhập lại
              </Button>
            </div>
          )}
          {!edit && (
            <section className={styles.quick} aria-labelledby={`${id}-quick`}>
              <div className={styles.quickHead}>
                <h2 id={`${id}-quick`}>
                  <Icon name="auto_awesome" color="var(--color-accent)" /> Điền nhanh{" "}
                  <span className="text-small muted">(không bắt buộc)</span>
                </h2>
                <Button variant="tertiary" onClick={() => setDescription(SAMPLE_DESCRIPTION)}>
                  Dùng đoạn mẫu
                </Button>
              </div>
              <label htmlFor={`${id}-description`} className="text-small muted">
                Mô tả phòng bằng một đoạn văn để điền nhanh. Homie sẽ điền các mục bên dưới, bạn vẫn
                sửa được.
              </label>
              <textarea
                data-test="listing-description"
                id={`${id}-description`}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ví dụ: Phòng 22m2 có gác, máy lạnh ở Quận 10, giá 3,8 triệu. Điện 3.800đ/kWh, nước 100k/người…"
              />
              <div className={styles.quickActions}>
                <Button
                  data-test="listing-autofill"
                  variant="secondary"
                  iconLeft="auto_awesome"
                  disabled={!description.trim()}
                  onClick={fillFromDescription}
                >
                  Điền tự động
                </Button>
                {filled && (
                  <span role="status" className={styles.ok}>
                    {filled}
                  </span>
                )}
              </div>
            </section>
          )}

          <section id={`${id}-s1`} className={styles.section} aria-labelledby={`${id}-h1`}>
            <SectionTitle id={`${id}-h1`} number={1}>
              Thông tin cơ bản
            </SectionTitle>
            <Input
              required
              data-test="listing-title"
              label="Tiêu đề"
              placeholder="Phòng có gác, máy lạnh gần ĐH Bách Khoa"
              value={draft.title}
              error={errors.title}
              helper={hint("title", "Ngắn gọn, nêu điểm nổi bật của phòng.")}
              onChange={(e) => update("title", e.target.value)}
            />
            <div className={styles.grid}>
              <Input
                required
                data-test="listing-price"
                label="Giá thuê (đ/tháng)"
                inputMode="numeric"
                placeholder="3.800.000"
                value={draft.price}
                error={errors.price}
                helper={hint("price")}
                onChange={(e) => update("price", withDots(e.target.value))}
              />
              <Input
                required
                data-test="listing-area"
                label="Diện tích (m²)"
                inputMode="decimal"
                placeholder="22"
                value={draft.area}
                error={errors.area}
                helper={hint("area")}
                onChange={(e) => update("area", e.target.value.replace(/[^\d.,]/g, ""))}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor={`${id}-type`}>
                Loại phòng <span className={styles.required}>*</span>
              </label>
              <select
                required
                data-test="listing-type"
                id={`${id}-type`}
                value={draft.roomType}
                aria-invalid={Boolean(errors.roomType)}
                aria-describedby={`${id}-type-msg`}
                onChange={(e) => update("roomType", e.target.value as RoomType | "")}
              >
                <option value="">Chọn loại phòng</option>
                {Object.entries(ROOM_TYPE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              {errors.roomType ? (
                <p id={`${id}-type-msg`} className={styles.error}>
                  {errors.roomType}
                </p>
              ) : (
                auto.has("roomType") && (
                  <p id={`${id}-type-msg`} className="text-small muted">
                    {AUTO_HINT}
                  </p>
                )
              )}
            </div>
            <div className={styles.grid}>
              <Input
                required
                data-test="listing-address"
                label="Địa chỉ"
                iconLeft="location_on"
                placeholder="125/4 Tô Hiến Thành, Phường 13"
                value={draft.address}
                error={errors.address}
                helper={hint("address", "Số nhà, tên đường, phường.")}
                onChange={(e) => update("address", e.target.value)}
              />
              <div className={styles.field}>
                <label htmlFor={`${id}-district`}>
                  Quận/huyện <span className={styles.required}>*</span>
                </label>
                <select
                  required
                  data-test="listing-district"
                  id={`${id}-district`}
                  value={draft.district}
                  aria-invalid={Boolean(errors.district)}
                  aria-describedby={`${id}-district-msg`}
                  onChange={(e) => update("district", e.target.value)}
                >
                  <option value="">Chọn quận/huyện</option>
                  {[...new Set([...districts, draft.district].filter(Boolean))].map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
                {errors.district ? (
                  <p id={`${id}-district-msg`} className={styles.error}>
                    {errors.district}
                  </p>
                ) : (
                  auto.has("district") && (
                    <p id={`${id}-district-msg`} className="text-small muted">
                      {AUTO_HINT}
                    </p>
                  )
                )}
              </div>
            </div>
            {errorAtPin && (
              <p role="alert" className={styles.error}>
                Chưa xác định được tọa độ. Kiểm tra địa chỉ hoặc chọn ghim trên bản đồ.
              </p>
            )}
            {showMap || errorAtPin ? (
              <Suspense fallback={<p role="status">Đang tải bản đồ…</p>}>
                <ListingPinMap
                  location={draft.location}
                  onPick={(point) => {
                    setShowMap(true);
                    update("location", point);
                  }}
                  disabled={saving}
                />
              </Suspense>
            ) : (
              <p className="text-small muted">
                Homie định vị theo địa chỉ khi bạn lưu tin.{" "}
                <Button
                  data-test="listing-open-map"
                  variant="tertiary"
                  onClick={() => setShowMap(true)}
                >
                  Mở bản đồ để đặt ghim
                </Button>
              </p>
            )}
            {draft.location && (
              <div className={styles.actions}>
                <span role="status">
                  Đã ghim {draft.location.lat.toFixed(5)}, {draft.location.lng.toFixed(5)}
                </span>
                <Button
                  data-test="listing-unpin"
                  variant="tertiary"
                  onClick={() => update("location", null)}
                >
                  Bỏ ghim
                </Button>
              </div>
            )}
          </section>

          <section id={`${id}-s2`} className={styles.section} aria-labelledby={`${id}-h2`}>
            <SectionTitle id={`${id}-h2`} number={2}>
              Tiện nghi và chi phí
            </SectionTitle>
            <fieldset className={styles.amenities}>
              <legend>
                Tiện nghi
                {auto.has("amenities") && <span className="muted"> · Đã điền tự động</span>}
              </legend>
              <div className={styles.choices}>
                {[...new Set([...LISTING_AMENITIES, ...initial.amenities, ...draft.amenities])].map(
                  (label) => (
                    <label key={label}>
                      <input
                        type="checkbox"
                        checked={draft.amenities.includes(label)}
                        onChange={(e) =>
                          update(
                            "amenities",
                            e.target.checked
                              ? [...draft.amenities, label]
                              : draft.amenities.filter((item) => item !== label),
                          )
                        }
                      />{" "}
                      {label}
                    </label>
                  ),
                )}
              </div>
            </fieldset>
            <div className={styles.grid}>
              {FEE_INPUTS.map(([key, label, placeholder, helper]) => (
                <Input
                  key={key}
                  data-test={`listing-${key}`}
                  label={label}
                  inputMode="numeric"
                  placeholder={placeholder}
                  value={draft[key]}
                  error={errors[key]}
                  helper={hint(key, helper)}
                  onChange={(e) => update(key, withDots(e.target.value))}
                />
              ))}
            </div>
            <div className={styles.field}>
              <label htmlFor={`${id}-rules`}>Nội quy</label>
              <textarea
                id={`${id}-rules`}
                rows={3}
                value={draft.rules}
                onChange={(e) => update("rules", e.target.value)}
                placeholder="Mỗi nội quy một dòng"
              />
              {auto.has("rules") && <p className="text-small muted">{AUTO_HINT}</p>}
            </div>
          </section>

          <section id={`${id}-s3`} className={styles.section} aria-labelledby={`${id}-h3`}>
            <SectionTitle id={`${id}-h3`} number={3}>
              Hình ảnh và liên hệ
            </SectionTitle>
            <div className={styles.photoHead}>
              <span>
                Ảnh phòng <span className={styles.required}>*</span>
              </span>
              <span className="text-small muted">
                {photos.length}/{MAX_PHOTOS} ảnh
              </span>
            </div>
            {photos.length > 0 && (
              <ul className={styles.photos}>
                {photos.map((photo, index) => (
                  <li key={"file" in photo ? `${index}-${photo.file.name}` : photo.url}>
                    <PhotoPreview photo={photo} index={index} />
                    {index === 0 && <span className={styles.cover}>Ảnh bìa</span>}
                    <Button
                      variant="tertiary"
                      aria-label={`Bỏ ảnh ${index + 1}`}
                      onClick={() => {
                        setDirty(true);
                        setPhotoError("");
                        setPhotos((current) => current.filter((_, position) => position !== index));
                      }}
                    >
                      Bỏ ảnh
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {/* The file input, which normally shows this error, is hidden once full. */}
            {photos.length >= MAX_PHOTOS && photoError && (
              <p role="alert" className={styles.error}>
                {photoError}
              </p>
            )}
            {photos.length < MAX_PHOTOS && (
              <Input
                data-test="listing-photos"
                type="file"
                className={styles.photoInput}
                label="Chọn ảnh phòng"
                multiple
                accept={PHOTO_TYPES.join(",")}
                aria-required="true"
                helper="Ảnh đầu tiên là ảnh bìa. JPG, PNG hoặc WebP, tối đa 5 MiB mỗi ảnh."
                error={photoError || errors.photos}
                onChange={(e) => {
                  if (e.target.files) addPhotos(e.target.files);
                  e.target.value = "";
                }}
              />
            )}
            <div className={styles.grid}>
              <Input
                required
                data-test="listing-name"
                label="Tên người liên hệ"
                iconLeft="person"
                placeholder="Chị Lan"
                value={draft.name}
                error={errors.name}
                helper={hint("name")}
                onChange={(e) => update("name", e.target.value)}
              />
              <Input
                required
                data-test="listing-phone"
                label="Số điện thoại"
                iconLeft="call"
                type="tel"
                inputMode="tel"
                placeholder="0909412128"
                value={draft.phone}
                error={errors.phone}
                helper={hint("phone")}
                onChange={(e) => update("phone", e.target.value)}
              />
            </div>
            <Input
              data-test="listing-zalo"
              label="Zalo"
              placeholder="https://zalo.me/0909412128"
              value={draft.zalo}
              helper={hint("zalo", "Không bắt buộc.")}
              onChange={(e) => update("zalo", e.target.value)}
            />
            <Input
              required
              data-test="listing-source"
              label="Link nguồn tin đăng"
              iconLeft="link"
              type="url"
              placeholder="https://"
              value={draft.source}
              error={errors.source}
              helper="Link bài đăng gốc của phòng này."
              onChange={(e) => update("source", e.target.value)}
            />
          </section>

          {submitError && (
            <p role="alert" className={styles.error}>
              {submitError}
            </p>
          )}
          <div className={styles.bar}>
            {errorCount > 0 ? (
              <span className={styles.error} role="alert">
                <Icon name="error" /> Còn {errorCount} mục cần sửa
              </span>
            ) : (
              <span className="text-small muted">
                {edit
                  ? dirty
                    ? "Có thay đổi chưa lưu."
                    : "Chưa có thay đổi."
                  : keepsDraft && changed
                    ? "Bản nháp được tự lưu trên trình duyệt này (trừ ảnh)."
                    : "Tin sẽ hiển thị ngay sau khi đăng."}
              </span>
            )}
            <div className={styles.actions}>
              <Button
                data-test="listing-cancel"
                variant="secondary"
                onClick={() => (changed ? setConfirmCancel(true) : onCancel())}
              >
                Hủy
              </Button>
              <Button data-test="listing-submit" type="submit" disabled={edit && !dirty}>
                {saving ? "Đang lưu tin…" : submitLabel}
              </Button>
            </div>
          </div>
        </fieldset>
      </form>
      <Dialog
        open={confirmCancel}
        title={keepsDraft ? "Rời trang đăng tin?" : "Bỏ thông tin đã nhập?"}
        onClose={() => setConfirmCancel(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmCancel(false)}>
              Tiếp tục chỉnh sửa
            </Button>
            {keepsDraft ? (
              <>
                <Button
                  variant="danger"
                  onClick={() => {
                    startOver();
                    onCancel();
                  }}
                >
                  Xóa bản nháp
                </Button>
                <Button onClick={onCancel}>Giữ nháp và thoát</Button>
              </>
            ) : (
              <Button variant="danger-solid" onClick={onCancel}>
                Bỏ thông tin
              </Button>
            )}
          </>
        }
      >
        {keepsDraft
          ? "Bản nháp đã được lưu trên trình duyệt này, lần sau vào lại bạn có thể đăng tiếp. Ảnh đã chọn sẽ cần chọn lại."
          : edit
            ? "Các thay đổi chưa lưu sẽ bị mất."
            : "Thông tin bạn đã nhập sẽ không được lưu."}
      </Dialog>
    </>
  );
}
