import { AccountMenu } from "./AccountMenu";
import { Button } from "@/components/ui/Button";
import { useAccount, type AccountView } from "./useAccount";

export function AccountButtons({ onClose }: { onClose?: () => void }) {
  const { user, open } = useAccount();
  const show = (view: AccountView) => {
    onClose?.();
    open(view);
  };
  if (user) return <AccountMenu name={user.fullName} />;
  return (
    <>
      <Button
        data-test="open-login"
        fullWidth={!!onClose}
        variant="secondary"
        onClick={() => show("login")}
      >
        Đăng nhập
      </Button>
      <Button data-test="open-register" fullWidth={!!onClose} onClick={() => show("register")}>
        Đăng ký
      </Button>
    </>
  );
}
