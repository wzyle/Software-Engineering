import { Link } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <span>Homie · CS300, Nhóm 05</span>
        <nav aria-label="Liên kết chân trang" className={styles.nav}>
          <Link to={ROUTES.home}>Trang chủ</Link>
          <Link to={ROUTES.search}>Tìm phòng</Link>
          <Link to={ROUTES.compare}>So sánh</Link>
        </nav>
      </div>
    </footer>
  );
}
