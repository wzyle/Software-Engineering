import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Input } from "@/components/ui/Input";
import { ApiError } from "@/lib/apiError";
import type { AccountView } from "./useAccount";
import styles from "./AccountDialog.module.css";

const titles = {
  login: "Đăng nhập",
  register: "Đăng ký",
};

function message(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === "EMAIL_IN_USE")
      return "Email này đã được đăng ký. Hãy đăng nhập hoặc dùng email khác.";
    if (error.code === "INVALID_CREDENTIALS") return "Email hoặc mật khẩu không đúng.";
    if (error.status === 400) return "Kiểm tra lại họ tên, email và mật khẩu.";
  }
  return "Chưa kết nối được với Homie. Vui lòng thử lại.";
}

interface Props {
  view: AccountView;
  notice: string;
  pending: boolean;
  busy: boolean;
  submit: (fields: Record<string, string>) => Promise<void>;
  switchTo: (view: AccountView) => void;
  close: () => void;
}

export function AccountDialog({ view, notice, pending, busy, submit, switchTo, close }: Props) {
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const registering = view === "register";
  const title = titles[view];
  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    panel.querySelector("input")?.focus();
    return () => panel.close();
  }, []);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    if (registering && fields.password.length < 8) {
      setError("Mật khẩu cần ít nhất 8 ký tự.");
      return;
    }
    if (registering && fields.passwordConfirmation !== fields.password) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    if (registering && !fields.fullName.trim()) {
      setError("Vui lòng nhập họ và tên.");
      return;
    }
    setError("");
    try {
      await submit(fields);
    } catch (error) {
      setError(message(error));
    }
  }

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="account-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className={styles.top}>
        <h2 id="account-title" className="text-h1">
          {title}
          {pending ? " để lưu phòng" : ""}
        </h2>
        <IconButton icon="close" label="Đóng" onClick={close} disabled={busy} />
      </div>
      <form data-test="auth-form" onSubmit={send} className={styles.form}>
        {notice && <p role="status">{notice}</p>}
        {registering && (
          <Input label="Họ và tên" name="fullName" autoComplete="name" required iconLeft="person" />
        )}
        <Input
          label="Email"
          name="email"
          type="email"
          required
          autoComplete="username"
          placeholder="ten@example.com"
          iconLeft="mail"
        />
        <Input
          label="Mật khẩu"
          name="password"
          type="password"
          iconLeft="lock"
          required
          autoComplete={view === "login" ? "current-password" : "new-password"}
          minLength={view === "login" ? undefined : 8}
          placeholder={view === "login" ? undefined : "Ít nhất 8 ký tự"}
        />
        {registering && (
          <Input
            label="Xác nhận mật khẩu"
            name="passwordConfirmation"
            type="password"
            iconLeft="lock"
            autoComplete="new-password"
            required
          />
        )}
        {registering && (
          <fieldset className={styles.roles}>
            <legend>Bạn muốn làm gì?</legend>
            <label>
              <input type="radio" name="role" value="ROOM_SEEKER" defaultChecked />
              Tìm phòng
            </label>
            <label>
              <input type="radio" name="role" value="LISTING_PROVIDER" />
              Đăng tin
            </label>
          </fieldset>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <Button data-test="auth-submit" type="submit" fullWidth disabled={busy}>
          {busy ? "Đang xử lý…" : title}
        </Button>

        <div className={styles.switch}>
          {registering ? "Đã có tài khoản?" : "Chưa có tài khoản?"}
          <Button
            variant="tertiary"
            disabled={busy}
            onClick={() => switchTo(registering ? "login" : "register")}
          >
            {registering ? "Đăng nhập" : "Đăng ký"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
