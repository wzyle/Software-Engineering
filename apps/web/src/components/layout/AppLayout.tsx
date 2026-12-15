import { AccountProvider } from "@/features/auth/AccountProvider";
import { Outlet, ScrollRestoration } from "react-router-dom";
import { Footer } from "./Footer";
import { Header } from "./Header";
import styles from "./AppLayout.module.css";

export function AppLayout() {
  return (
    <AccountProvider>
      <div className={styles.layout}>
        <Header />
        <main className={styles.main}>
          <Outlet />
        </main>
        <Footer />
        <ScrollRestoration />
      </div>
    </AccountProvider>
  );
}
