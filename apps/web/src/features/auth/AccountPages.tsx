import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { IconButton } from "@/components/ui/IconButton";
import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import { RoomCardSkeleton } from "@/components/rooms/RoomCardSkeleton";
import { useResource } from "@/hooks/useResource";
import { ApiError } from "@/lib/apiError";
import { formatVnd } from "@/lib/formatters";
import { useAccount, type PasswordChange } from "./useAccount";
import styles from "./AccountPages.module.css";

const fields = [
  ["currentPassword", "Mật khẩu hiện tại"],
  ["newPassword", "Mật khẩu mới"],
  ["passwordConfirmation", "Xác nhận mật khẩu mới"],
] as const;
type Errors = Partial<Record<keyof PasswordChange | "form", string>>;

function PasswordField({
  name,
  label,
  error,
  clear,
}: {
  name: keyof PasswordChange;
  label: string;
  error?: string;
  clear: () => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={styles.password}>
      <Input
        name={name}
        label={label}
        iconLeft="lock"
        error={error}
        type={visible ? "text" : "password"}
        onChange={clear}
        autoComplete={name === "currentPassword" ? "current-password" : "new-password"}
      />
      <IconButton
        className={styles.eye}
        label={(visible ? "Ẩn " : "Hiện ") + label.toLowerCase()}
        icon={visible ? "visibility_off" : "visibility"}
        onClick={() => setVisible(!visible)}
      />
    </div>
  );
}

function PasswordPage() {
  const { changePassword, busy } = useAccount();
  const [errors, setErrors] = useState<Errors>({});
  const [version, setVersion] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const currentPassword = String(data.get("currentPassword") ?? "");
    const newPassword = String(data.get("newPassword") ?? "");
    const passwordConfirmation = String(data.get("passwordConfirmation") ?? "");
    const next: Errors = {};
    if (!currentPassword) next.currentPassword = "Nhập mật khẩu hiện tại.";
    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword))
      next.newPassword = "Mật khẩu cần ít nhất 8 ký tự, có cả chữ và số.";
    else if (currentPassword === newPassword)
      next.newPassword = "Mật khẩu mới cần khác mật khẩu hiện tại.";
    if (!passwordConfirmation) next.passwordConfirmation = "Nhập lại mật khẩu mới.";
    else if (passwordConfirmation !== newPassword)
      next.passwordConfirmation = "Mật khẩu không khớp.";
    setErrors(next);
    if (Object.keys(next).length) return;
    try {
      await changePassword({ currentPassword, newPassword, passwordConfirmation });
    } catch (error) {
      if (error instanceof ApiError && error.status === 400)
        setErrors({ currentPassword: "Mật khẩu hiện tại không đúng." });
      else setErrors({ form: "Chưa đổi được mật khẩu. Vui lòng thử lại." });
    }
  }
  return (
    <div className={styles.center}>
      <section className={styles.card}>
        <h1>Đổi mật khẩu</h1>
        <p className="text-small muted">Mật khẩu mới cần ít nhất 8 ký tự, có cả chữ và số.</p>
        <form key={version} onSubmit={submit} noValidate>
          {fields.map(([name, label]) => (
            <PasswordField
              key={name}
              name={name}
              label={label}
              error={errors[name]}
              clear={() => setErrors((prev) => ({ ...prev, [name]: undefined, form: undefined }))}
            />
          ))}
          {errors.form && <p role="alert">{errors.form}</p>}
          <div className={styles.actions}>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setVersion((v) => v + 1);
                setErrors({});
              }}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Đang lưu…" : "Lưu thay đổi"}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}

function SavedRooms() {
  const { items, loadFailed, retry, toggleSave } = useAccount();
  const navigate = useNavigate();
  if (loadFailed)
    return (
      <EmptyState message="Chưa tải được phòng đã lưu." actionLabel="Thử lại" onAction={retry} />
    );
  if (!items)
    return (
      <div className={styles.grid} aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <RoomCardSkeleton key={i} />
        ))}
      </div>
    );
  if (!items.length)
    return (
      <EmptyState
        icon="favorite"
        message="Bạn chưa lưu phòng nào."
        actionLabel="Tìm phòng"
        onAction={() => navigate(ROUTES.search)}
      />
    );
  return (
    <>
      <p className="text-small muted">{items.length} phòng</p>
      <div className={styles.grid}>
        {items.map(({ roomId, title, price, status, district, area, thumbnail }) => (
          <article key={roomId} className={styles.room}>
            <PhotoPlaceholder src={thumbnail ?? undefined} label={title} className={styles.photo} />
            <IconButton
              className={styles.remove}
              icon="favorite"
              variant="surface"
              active
              activeColor="var(--color-danger)"
              label={"Bỏ lưu " + title}
              onClick={() => toggleSave(roomId)}
            />
            <div className={styles.description}>
              <div>
                <strong>{formatVnd(price)}</strong> /tháng
              </div>
              {status === "AVAILABLE" ? (
                <Link to={ROUTES.room(roomId)}>{title}</Link>
              ) : (
                <span>
                  {title} · {status === "RENTED" ? "Đã cho thuê" : "Tin đã gỡ"}
                </span>
              )}
              <p className="text-small muted">
                {area} m² · {district}
              </p>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

function Listings() {
  const { listings } = useAccount();
  const { resource, reload } = useResource("listings", listings);
  if (resource.status === "loading") return <p role="status">Đang tải tin đăng…</p>;
  if (resource.status === "error")
    return <EmptyState message="Chưa tải được tin đăng." actionLabel="Thử lại" onAction={reload} />;
  if (!resource.data.length)
    return <EmptyState icon="add_home" message="Bạn chưa có tin đăng nào." />;
  return (
    <ul>
      {resource.data.map((item) => (
        <li className={styles.listing} key={item.id}>
          <div>
            {item.status === "AVAILABLE" ? (
              <Link to={ROUTES.room(item.id)}>{item.title}</Link>
            ) : (
              item.title
            )}
            <p className="text-small muted">{item.address}</p>
          </div>
          <b>{formatVnd(item.price)}/tháng</b>
          <span>{item.status === "AVAILABLE" ? "Còn trống" : "Đã cho thuê"}</span>
        </li>
      ))}
    </ul>
  );
}

export function AccountPage({ page }: { page: "password" | "listings" | "saved" }) {
  const { user, open } = useAccount();
  const navigate = useNavigate();
  if (!user)
    return (
      <div className={"wrap " + styles.page}>
        <EmptyState
          icon="lock"
          message="Vui lòng đăng nhập để tiếp tục."
          actionLabel="Đăng nhập"
          onAction={() => open("login")}
        />
      </div>
    );
  if (page === "password") return <PasswordPage />;
  const saved = page === "saved";
  const allowed = user.role === (saved ? "ROOM_SEEKER" : "LISTING_PROVIDER");
  return (
    <div className={"wrap " + styles.page}>
      <h1>{saved ? "Phòng đã lưu" : "Tin đăng của tôi"}</h1>
      {allowed ? (
        saved ? (
          <SavedRooms />
        ) : (
          <Listings />
        )
      ) : (
        <EmptyState
          icon="lock"
          message={
            saved
              ? "Phòng đã lưu dành cho người tìm phòng."
              : "Tin đăng của tôi dành cho người đăng tin."
          }
          actionLabel="Về trang chủ"
          onAction={() => navigate(ROUTES.home)}
        />
      )}
    </div>
  );
}
