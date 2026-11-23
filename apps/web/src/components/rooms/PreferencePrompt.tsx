import { Link } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Icon } from "@/components/ui/Icon";
import styles from "./PreferencePrompt.module.css";

/** Prompt shown wherever AI scoring is unavailable until criteria and destination are set. */
export function PreferencePrompt() {
  return (
    <div className={styles.prompt}>
      <Icon name="tune" size={24} color="var(--color-accent)" />
      <div className={styles.text}>Đặt điểm đến và tiêu chí ưu tiên để xem phân tích</div>
      <Link to={{ pathname: ROUTES.search, hash: "#prefs" }} className={styles.link}>
        Đặt tiêu chí ưu tiên
      </Link>
    </div>
  );
}
