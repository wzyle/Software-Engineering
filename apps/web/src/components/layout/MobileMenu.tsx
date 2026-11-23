import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { NAV_ITEMS, isNavActive } from "./navItems";
import styles from "./MobileMenu.module.css";

interface MobileMenuProps {
  count: number;
  onClose: () => void;
  onAuth: () => void;
}

export function MobileMenu({ count, onClose, onAuth }: MobileMenuProps) {
  const { pathname } = useLocation();
  useEscapeKey(true, onClose);

  const handleAuth = () => {
    onClose();
    onAuth();
  };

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
        </nav>
        <div className={styles.auth}>
          <Button variant="secondary" fullWidth onClick={handleAuth}>
            Đăng nhập
          </Button>
          <Button variant="primary" fullWidth onClick={handleAuth}>
            Đăng ký
          </Button>
        </div>
      </div>
    </div>
  );
}
