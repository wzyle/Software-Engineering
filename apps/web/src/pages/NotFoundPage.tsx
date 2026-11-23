import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/app/routes";
import { EmptyState } from "@/components/ui/EmptyState";

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="wrap" style={{ paddingTop: 48, paddingBottom: 64 }}>
      <h1 className="sr-only">Không tìm thấy trang</h1>
      <EmptyState
        icon="explore_off"
        message="Không tìm thấy trang bạn cần. Quay về trang chủ để tiếp tục tìm phòng nhé."
        actionLabel="Về trang chủ"
        onAction={() => navigate(ROUTES.home)}
      />
    </div>
  );
}
