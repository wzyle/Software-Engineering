import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { AccountButtons } from "@/features/auth/AccountButtons";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { LinkButton } from "@/components/ui/LinkButton";
import { useCompare } from "@/hooks/useStores";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { MobileMenu } from "./MobileMenu";
import { NAV_ITEMS, isNavActive } from "./navItems";
import styles from "./Header.module.css";

export function Header() {
  const narrow = useMediaQuery("(max-width: 959px)");
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const { ids } = useCompare();
  const count = ids.length;

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to={ROUTES.home} aria-label="Homie, về Trang chủ" className={styles.logo}>
          Homie
        </Link>
        {!narrow && (
          <nav aria-label="Điều hướng chính" className={styles.nav}>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.key}
                to={item.to}
                aria-current={isNavActive(item, pathname) ? "page" : undefined}
              >
                {item.label}
                {item.key === "compare" && count > 0 && (
                  <span className={styles.badge} aria-label={`${count} phòng đang chọn`}>
                    {count}
                  </span>
                )}
              </Link>
            ))}
          </nav>
        )}
        <div className={styles.actions}>
          {narrow ? (
            <>
              {count > 0 && (
                <Link
                  to={ROUTES.compare}
                  className={styles.compareLink}
                  aria-label={`So sánh, ${count} phòng`}
                >
                  <Icon name="compare_arrows" />
                  <span className={styles.badge}>{count}</span>
                </Link>
              )}
              <IconButton icon="menu" label="Mở menu" onClick={() => setMenuOpen(true)} />
            </>
          ) : (
            <>
              {/* UI Design 2.1: "Đăng tin" sits beside the account buttons, outside the main nav. */}
              <LinkButton
                to={ROUTES.submitListing}
                variant="tertiary"
                iconLeft="add_home"
                aria-current={pathname === ROUTES.submitListing ? "page" : undefined}
              >
                Đăng tin
              </LinkButton>
              <AccountButtons />
            </>
          )}
        </div>
      </div>
      {menuOpen && narrow && <MobileMenu count={count} onClose={() => setMenuOpen(false)} />}
    </header>
  );
}
