import { useRef, type KeyboardEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Icon } from "@/components/ui/Icon";
import { usePopover } from "@/hooks/usePopover";
import { useAccount } from "./useAccount";
import styles from "./AccountMenu.module.css";

const links = [
  { to: ROUTES.listings, icon: "list_alt", label: "Tin đăng của tôi" },
  { to: ROUTES.password, icon: "key", label: "Đổi mật khẩu" },
];

export function AccountItems({
  mobile = false,
  onClose,
}: {
  mobile?: boolean;
  onClose: () => void;
}) {
  const { user, logout, busy } = useAccount();
  const { pathname } = useLocation();
  const role = mobile ? undefined : "menuitem";
  if (!user) return null;
  return (
    <>
      <div className={styles.name}>{user.fullName}</div>
      {links.map(({ to, icon, label }) => (
        <Link
          key={to}
          data-test={to === ROUTES.password ? "change-password" : "my-listings"}
          role={role}
          to={to}
          aria-current={pathname === to ? "page" : undefined}
          className={styles.item}
          onClick={onClose}
        >
          <Icon name={icon} color="var(--color-text-muted)" />
          {label}
        </Link>
      ))}
      <button
        type="button"
        role={role}
        className={styles.item}
        disabled={busy}
        data-test="logout"
        onClick={() => {
          onClose();
          void logout();
        }}
      >
        <Icon name="logout" color="var(--color-text-muted)" />
        Đăng xuất
      </button>
    </>
  );
}

export function AccountMenu({ name }: { name: string }) {
  const { open, setOpen, ref } = usePopover<HTMLDivElement>();
  const trigger = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const active = links.some((link) => link.to === pathname);
  const initial = Array.from(name.trim().split(/\s+/).at(-1) || "?")[0].toLocaleUpperCase("vi");
  function keyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && open) {
      setOpen(false);
      trigger.current?.focus();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (!open) setOpen(true);
    const container = ref.current;
    if (!container) return;
    const key = event.key;
    requestAnimationFrame(() => {
      const items = Array.from(
        container.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'),
      );
      const index = items.findIndex((el) => el === document.activeElement);
      const last = items.length - 1;
      const next =
        key === "Home"
          ? 0
          : key === "End"
            ? last
            : key === "ArrowUp"
              ? index <= 0
                ? last
                : index - 1
              : (index + 1) % items.length;
      items[next]?.focus();
    });
  }
  return (
    <div
      ref={ref}
      className={styles.wrapper}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        ref={trigger}
        data-test="account-menu"
        onKeyDown={keyDown}
        className={styles.trigger}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-current={active ? "page" : undefined}
        onClick={() => setOpen(!open)}
      >
        <span className={styles.initial} aria-hidden="true">
          {initial}
        </span>
        Tài khoản
        <Icon name={open ? "expand_less" : "expand_more"} color="var(--color-text-muted)" />
      </button>
      {open && (
        <div
          role="menu"
          tabIndex={-1}
          onKeyDown={keyDown}
          aria-label="Tài khoản"
          className={styles.menu}
        >
          <AccountItems onClose={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
