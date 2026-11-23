import { Link } from "react-router-dom";
import { Icon } from "@/components/ui/Icon";
import styles from "./Breadcrumbs.module.css";

export interface Crumb {
  label: string;
  /** Omit on the current page. */
  to?: string;
}

export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="Đường dẫn">
      <ol className={styles.crumbs}>
        {items.map((crumb, index) => {
          const last = index === items.length - 1;
          return (
            <li key={crumb.label} aria-current={last ? "page" : undefined}>
              {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : crumb.label}
              {!last && <Icon name="chevron_right" size={16} color="var(--color-text-muted)" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
