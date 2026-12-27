import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { updateListing } from "@/features/listings/listingApi";
import { useToast } from "@/hooks/useToast";
import { ApiError } from "@/lib/apiError";
import { formatVnd } from "@/lib/formatters";
import { deleteListing, listMyListings, type ProviderListingItem } from "@/services/searchApi";
import styles from "./MyListingsPage.module.css";

export interface MyListingsPageProps {
  /** Optional token override used before global auth context is wired or in unit tests. */
  accessToken?: string | null;
}

const STATUS_LABEL: Record<ProviderListingItem["status"], string> = {
  AVAILABLE: "Còn trống",
  RENTED: "Đã cho thuê",
};

function readWindowToken(): string | null {
  return (window as Window & { __HOMIE_ACCESS_TOKEN__?: string }).__HOMIE_ACCESS_TOKEN__ ?? null;
}

export function MyListingsPage({ accessToken }: MyListingsPageProps) {
  const { notify } = useToast();
  const navigate = useNavigate();
  const [switching, setSwitching] = useState<string | null>(null);
  const [windowToken, setWindowToken] = useState<string | null>(readWindowToken);
  const token = accessToken !== undefined ? accessToken : windowToken;

  const [items, setItems] = useState<ProviderListingItem[]>([]);
  const [loading, setLoading] = useState(() => Boolean(token));
  const [error, setError] = useState<string | null>(() =>
    token ? null : "Vui lòng đăng nhập bằng tài khoản chủ tin đăng để xem danh sách tin.",
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmTarget, setConfirmTarget] = useState<ProviderListingItem | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    listMyListings(token, controller.signal)
      .then((res) => {
        setItems(res.items);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          setError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
        } else if (err instanceof ApiError && err.status === 403) {
          setError("Tài khoản hiện tại không có quyền quản lý tin đăng.");
        } else {
          setError("Không thể tải danh sách tin đăng. Vui lòng thử lại.");
        }
        setLoading(false);
      });

    return () => controller.abort();
  }, [token, reloadKey]);

  const handleRetry = () => {
    const latestToken = accessToken !== undefined ? accessToken : readWindowToken();
    if (accessToken === undefined) {
      setWindowToken(latestToken);
    }
    if (!latestToken) {
      setError("Vui lòng đăng nhập bằng tài khoản chủ tin đăng để xem danh sách tin.");
      return;
    }
    setLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  };

  const handleConfirmRemove = async () => {
    if (!confirmTarget || !token || removing) return;
    setRemoving(true);
    try {
      await deleteListing(confirmTarget.id, token);
      setItems((prev) => prev.filter((item) => item.id !== confirmTarget.id));
      notify("Đã gỡ tin đăng khỏi hệ thống");
      setConfirmTarget(null);
    } catch {
      notify("Gỡ tin thất bại, vui lòng thử lại");
    } finally {
      setRemoving(false);
    }
  };

  const toggleRented = async (item: ProviderListingItem) => {
    if (!token || switching) return;
    const status = item.status === "AVAILABLE" ? "RENTED" : "AVAILABLE";
    setSwitching(item.id);
    try {
      await updateListing(item.id, { status }, token);
      setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, status } : row)));
      notify(status === "RENTED" ? "Đã đánh dấu phòng đã cho thuê" : "Đã mở lại tin cho thuê");
    } catch {
      notify("Chưa cập nhật được trạng thái, vui lòng thử lại");
    } finally {
      setSwitching(null);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Tin của tôi</h1>
          <p className={styles.subtitle}>Quản lý các phòng trọ bạn đã đăng trên Homie</p>
        </div>
        {token && <Link to={ROUTES.submitListing}>Đăng phòng mới</Link>}
      </div>

      {loading ? (
        <div className={styles.list} aria-busy="true">
          <Skeleton height={92} />
          <Skeleton height={92} />
        </div>
      ) : error ? (
        <EmptyState
          icon="lock"
          message={error}
          actionLabel="Thử lại"
          actionVariant="secondary"
          onAction={handleRetry}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon="home_work"
          message="Bạn chưa có tin đăng nào. Các phòng trọ bạn đăng sẽ hiển thị tại đây để bạn dễ dàng chỉnh sửa hoặc gỡ tin."
        />
      ) : (
        <ul className={styles.list}>
          {items.map((item) => (
            <li data-test="listing-item" key={item.id} className={styles.card}>
              <div className={styles.info}>
                <div className={styles.topRow}>
                  <span
                    className={
                      item.status === "AVAILABLE" ? styles.badgeAvailable : styles.badgeRented
                    }
                  >
                    {STATUS_LABEL[item.status]}
                  </span>
                  <span className={styles.price}>{formatVnd(item.price)}/tháng</span>
                </div>
                <h2 className={styles.cardTitle}>{item.title}</h2>
                <p className={styles.address}>{item.address}</p>
              </div>
              <div className={styles.actions}>
                <Button
                  data-test="listing-edit"
                  variant="secondary"
                  iconLeft="edit"
                  onClick={() => void navigate(ROUTES.editListing(item.id))}
                >
                  Sửa
                </Button>
                <Button
                  data-test="listing-toggle"
                  variant="tertiary"
                  disabled={switching === item.id}
                  onClick={() => void toggleRented(item)}
                >
                  {item.status === "AVAILABLE" ? "Đánh dấu đã thuê" : "Mở lại tin"}
                </Button>
                <Button
                  data-test="listing-remove"
                  variant="danger"
                  iconLeft="delete"
                  onClick={() => setConfirmTarget(item)}
                >
                  Gỡ tin
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {confirmTarget && (
        <Dialog
          open
          title="Xác nhận gỡ tin đăng"
          onClose={() => {
            if (!removing) setConfirmTarget(null);
          }}
        >
          <p className={styles.dialogBody}>
            Bạn có chắc muốn gỡ tin <strong>{confirmTarget.title}</strong>? Tin đã gỡ sẽ không còn
            hiển thị trong kết quả tìm kiếm mới.
          </p>
          <div className={styles.dialogActions}>
            <Button
              data-test="listing-remove-cancel"
              variant="secondary"
              disabled={removing}
              onClick={() => setConfirmTarget(null)}
            >
              Hủy
            </Button>
            <Button
              data-test="listing-remove-confirm"
              variant="danger-solid"
              disabled={removing}
              onClick={() => void handleConfirmRemove()}
            >
              {removing ? "Đang gỡ..." : "Xác nhận gỡ"}
            </Button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
