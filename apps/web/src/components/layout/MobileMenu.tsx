import { AccountItems } from "@/features/auth/AccountMenu";
import { useAccount } from "@/features/auth/useAccount";
import { ROUTES } from "@/app/routes";
import { Link, useLocation } from "react-router-dom";
import { AccountButtons } from "@/features/auth/AccountButtons";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { NAV_ITEMS, isNavActive } from "./navItems";
import styles from "./MobileMenu.module.css";

interface MobileMenuProps {
  count: number;
  onClose: () => void;
}

export function MobileMenu({ count, onClose }: MobileMenuProps) {
  const { user } = useAccount();
  const { pathname } = useLocation();
  useEscapeKey(true, onClose);

  return (
    <div
      role="presentation"
      className={styles.overlay}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Menu" className={styles.panel}>
        <div className={styles.top}>
          <span className={styles.logo}>Homie</span>
          <IconButton icon="close" label="Đóng menu" onClick={onClose} />
        </div>
        <nav aria-label="Điều hướng chính" className={styles.nav}>
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item, pathname);
            return (
              <Link
                key={item.key}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`${styles.item} ${active ? styles.active : ""}`}
                onClick={onClose}
              >
                <Icon
                  name={item.icon}
                  color={active ? "var(--color-on-accent-soft)" : "var(--color-text-muted)"}
                />
                {item.label}
                {item.key === "compare" && count > 0 && (
                  <span className={styles.badge} aria-label={`${count} phòng đang chọn`}>
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
          <Link
            to={ROUTES.submitListing}
            aria-current={pathname === ROUTES.submitListing ? "page" : undefined}
            className={styles.item}
            onClick={onClose}
          >
            <Icon name="add_home" color="var(--color-text-muted)" />
            Đăng tin
          </Link>
          {user && <AccountItems mobile onClose={onClose} />}
        </nav>
        {!user && (
          <div className={styles.auth}>
            <AccountButtons onClose={onClose} />
          </div>
        )}
      </div>
    </div>
  );
}
