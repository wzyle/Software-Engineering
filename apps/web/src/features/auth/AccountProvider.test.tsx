import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Link, MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ToastProvider } from "@/app/providers/ToastProvider";
import { AccountPage } from "./AccountPages";
import { ROUTES } from "@/app/routes";
import { AccountProvider } from "./AccountProvider";
import { AccountButtons } from "./AccountButtons";
import { useAccount } from "./useAccount";

const session = {
  accessToken: "memory-only",
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
  user: { id: "test", fullName: "Minh", role: "ROOM_SEEKER", email: "minh@example.com" },
};
const mock = vi.fn();
function Room() {
  const account = useAccount();
  const location = useLocation();
  return (
    <>
      <AccountButtons />
      <Link to={ROUTES.saved}>Phòng đã lưu</Link>
      {location.pathname === ROUTES.saved && <AccountPage page="saved" />}
      {location.pathname === ROUTES.password && <AccountPage page="password" />}
      {location.pathname === ROUTES.listings && <AccountPage page="listings" />}
      <p>{location.pathname + location.search}</p>
      <button onClick={() => account.toggleSave("r1")}>
        {account.isSaved("r1") ? "Bỏ lưu" : "Lưu"}
      </button>
    </>
  );
}
function mount() {
  return render(
    <MemoryRouter initialEntries={["/phong/r1?searchId=abc"]}>
      <ToastProvider>
        <AccountProvider>
          <Room />
        </AccountProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}
const enter = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const choose = (name: string) => fireEvent.click(screen.getByRole("menuitem", { name }));
const send = (name: string) =>
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
function login() {
  enter(/^Email/, "minh@example.com");
  enter(/^Mật khẩu/, "password1");
  send("Đăng nhập");
}
const dialogPrototype = HTMLDialogElement.prototype;
const { showModal, close } = dialogPrototype;
beforeEach(() => {
  // jsdom does not implement native dialog methods.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.stubGlobal("fetch", mock);
  mount();
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  Object.assign(dialogPrototype, { showModal, close });
  mock.mockReset();
  vi.unstubAllGlobals();
});

it("resumes a save on the same search, uses Bearer, and clears the tab session on logout", async () => {
  mock
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(
      Response.json({
        items: [
          {
            roomId: "r1",
            title: "Phòng",
            district: "Q1",
            price: 2500000,
            area: 20,
            status: "AVAILABLE",
          },
        ],
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  click("Lưu");
  login();
  await screen.findByText("Bỏ lưu");
  expect(screen.getByText("/phong/r1?searchId=abc")).toBeTruthy();
  expect(mock.mock.calls[1]).toMatchObject([
    "/api/v1/me/saved-rooms/r1",
    { method: "PUT", headers: { Authorization: "Bearer memory-only" } },
  ]);
  expect(JSON.stringify(localStorage)).not.toContain(session.accessToken);
  expect(JSON.stringify(sessionStorage)).toContain(session.accessToken);
  click("Tài khoản");
  choose("Đăng xuất");
  await screen.findByText("Đăng ký");
  // Sign-out navigates after the logout request settles, so wait for it.
  expect(await screen.findByText("/")).toBeTruthy();
  expect(mock.mock.calls[3][1].body).toBeUndefined();
  expect(JSON.stringify(sessionStorage)).not.toContain(session.accessToken);
  expect(screen.getByText("Lưu")).toBeTruthy();
});

it("checks confirmation, registers the provider and requires a fresh login after password change", async () => {
  mock
    .mockResolvedValueOnce(
      Response.json(
        { ...session, user: { ...session.user, role: "LISTING_PROVIDER" } },
        { status: 201 },
      ),
    )
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  click("Đăng ký");
  enter(/^Họ và tên/, "Minh");
  enter(/^Email/, "minh@example.com");
  enter(/^Mật khẩu/, "password1");
  enter(/^Xác nhận/, "password2");
  fireEvent.click(screen.getByLabelText("Đăng tin"));
  send("Đăng ký");
  expect(screen.getByRole("alert").textContent).toMatch(/không khớp/);
  expect(mock).not.toHaveBeenCalled();
  enter(/^Xác nhận/, "password1");
  send("Đăng ký");
  await screen.findByRole("button", { name: "Tài khoản" });
  expect(JSON.parse(mock.mock.calls[0][1].body).role).toBe("LISTING_PROVIDER");
  click("Tài khoản");
  choose("Đổi mật khẩu");
  enter(/^Mật khẩu hiện tại/, "password1");
  enter(/^Mật khẩu mới/, "password2");
  enter(/^Xác nhận/, "password2");
  click("Lưu thay đổi");
  await screen.findByRole("dialog", { name: "Đăng nhập" });
  expect(mock.mock.calls[1]).toMatchObject(["/api/v1/auth/password", { method: "PATCH" }]);
});

it("clears the user on protected 401 and handles invalid credentials", async () => {
  mock
    .mockResolvedValueOnce(
      Response.json({ error: { code: "INVALID_CREDENTIALS" } }, { status: 401 }),
    )
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(Response.json({ error: { code: "UNAUTHENTICATED" } }, { status: 401 }));
  click("Đăng nhập");
  login();
  expect((await screen.findByRole("alert")).textContent).toMatch(/không đúng/);
  login();
  await waitFor(() => expect(mock).toHaveBeenCalledTimes(3));
  await screen.findByRole("dialog", { name: "Đăng nhập" });
  expect(screen.queryByRole("button", { name: "Tài khoản" })).toBeNull();
});

it("uses the final name initial and the prototype menu for both roles", async () => {
  mock
    .mockResolvedValueOnce(
      Response.json({ ...session, user: { ...session.user, fullName: "Trần Minh Ánh" } }),
    )
    .mockResolvedValueOnce(Response.json({ items: [] }));
  click("Đăng nhập");
  login();
  const trigger = await screen.findByRole("button", { name: "Tài khoản" });
  expect(within(trigger).getByText("Á")).toBeTruthy();
  fireEvent.click(trigger);
  const menu = screen.getByRole("menu");
  expect(within(menu).getByText("Trần Minh Ánh")).toBeTruthy();
  expect(within(menu).getAllByRole("menuitem").length).toBe(3);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(within(menu).queryByText(session.user.email)).toBeNull();
  fireEvent.blur(trigger, { relatedTarget: null });
  expect(screen.getByRole("menu")).toBeTruthy();
  fireEvent.keyDown(trigger, { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.click(trigger);
  fireEvent.mouseDown(document.body);
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.click(trigger);
  choose("Tin đăng của tôi");
  expect(screen.getByText("Tin đăng của tôi dành cho người đăng tin.")).toBeTruthy();
  expect(mock).toHaveBeenCalledTimes(2);
});

it("shows the provider's listings in a separate view", async () => {
  mock
    .mockResolvedValueOnce(
      Response.json({ ...session, user: { ...session.user, role: "LISTING_PROVIDER" } }),
    )
    .mockResolvedValueOnce(
      Response.json({
        items: [
          { id: "r3", title: "Phòng 3", address: "Quận 1", price: 3300000, status: "AVAILABLE" },
        ],
      }),
    );
  click("Đăng nhập");
  login();
  fireEvent.click(await screen.findByRole("button", { name: "Tài khoản" }));
  choose("Tin đăng của tôi");
  await screen.findByRole("heading", { name: "Phòng 3" });
  expect(mock.mock.calls[1][0]).toBe("/api/v1/me/listings");
  expect(screen.queryByRole("menu")).toBeNull();
});

it("cancels a pending save when the guest closes the dialog", async () => {
  mock
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(Response.json({ items: [] }));
  click("Lưu");
  click("Đóng");
  click("Đăng nhập");
  login();
  await screen.findByRole("button", { name: "Tài khoản" });
  expect(screen.getByText("/phong/r1?searchId=abc")).toBeTruthy();
  expect(mock.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
    ["/api/v1/auth/login", "POST"],
    ["/api/v1/me/saved-rooms", "GET"],
  ]);
});

it("offers login after a duplicate email without creating a session", async () => {
  mock.mockResolvedValueOnce(Response.json({ error: { code: "EMAIL_IN_USE" } }, { status: 409 }));
  click("Đăng ký");
  enter(/^Họ và tên/, "Minh");
  enter(/^Email/, "minh@example.com");
  enter(/^Mật khẩu/, "password1");
  enter(/^Xác nhận/, "password1");
  send("Đăng ký");
  expect((await screen.findByRole("alert")).textContent).toMatch(/đã được đăng ký/);
  send("Đăng nhập");
  expect(screen.getByRole("dialog", { name: "Đăng nhập" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Tài khoản" })).toBeNull();
  expect(mock).toHaveBeenCalledTimes(1);
});

async function openPasswordPage() {
  mock
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(Response.json({ items: [] }));
  click("Đăng nhập");
  login();
  fireEvent.click(await screen.findByRole("button", { name: "Tài khoản" }));
  choose("Đổi mật khẩu");
  enter(/^Mật khẩu hiện tại/, "password1");
}

it.each([
  ["short1", "short1", "Mật khẩu cần ít nhất 8 ký tự, có cả chữ và số."],
  ["password", "password", "Mật khẩu cần ít nhất 8 ký tự, có cả chữ và số."],
  ["12345678", "12345678", "Mật khẩu cần ít nhất 8 ký tự, có cả chữ và số."],
  ["password1", "password1", "Mật khẩu mới cần khác mật khẩu hiện tại."],
  ["password2", "password3", "Mật khẩu không khớp."],
])("blocks the invalid password pair %s / %s before PATCH", async (next, confirm, error) => {
  await openPasswordPage();
  enter(/^Mật khẩu mới/, next);
  enter(/^Xác nhận/, confirm);
  click("Lưu thay đổi");
  expect(screen.getByText(error)).toBeTruthy();
  expect(mock).toHaveBeenCalledTimes(2);
});

it("keeps the session after an incorrect current password and clears sensitive fields on cancel", async () => {
  await openPasswordPage();
  mock.mockResolvedValueOnce(
    Response.json({ error: { code: "VALIDATION_ERROR" } }, { status: 400 }),
  );
  click("Hiện mật khẩu hiện tại");
  expect(screen.getByLabelText(/^Mật khẩu hiện tại/).getAttribute("type")).toBe("text");
  enter(/^Mật khẩu mới/, "password2");
  enter(/^Xác nhận/, "password2");
  click("Lưu thay đổi");
  await screen.findByText("Mật khẩu hiện tại không đúng.");
  expect(screen.getByRole("button", { name: "Tài khoản" })).toBeTruthy();
  click("Hủy");
  for (const label of [/^Mật khẩu hiện tại/, /^Mật khẩu mới/, /^Xác nhận/]) {
    const input = screen.getByLabelText<HTMLInputElement>(label);
    expect(input.type).toBe("password");
    expect(input.value).toBe("");
    expect(input.getAttribute("aria-invalid")).toBe("false");
  }
  expect(mock).toHaveBeenCalledTimes(3);
});

it("navigates the avatar menu by keyboard, wraps and returns focus on Escape", async () => {
  mock
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(Response.json({ items: [] }));
  click("Đăng nhập");
  login();
  const trigger = await screen.findByRole("button", { name: "Tài khoản" });
  trigger.focus();
  for (const [key, target] of [
    ["ArrowDown", "Tin đăng của tôi"],
    ["ArrowUp", "Đăng xuất"],
    ["Home", "Tin đăng của tôi"],
    ["ArrowDown", "Đổi mật khẩu"],
    ["End", "Đăng xuất"],
  ]) {
    fireEvent.keyDown(document.activeElement!, { key });
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: target })),
    );
  }
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(document.activeElement).toBe(trigger);
  expect(screen.queryByRole("menu")).toBeNull();
});

it("retries loading private rooms in place and removes the saved room with Bearer auth", async () => {
  mock
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({
        items: [
          {
            roomId: "r1",
            title: "Phòng A",
            district: "Q1",
            price: 3000000,
            area: 18,
            status: "AVAILABLE",
          },
        ],
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json({ items: [] }));
  fireEvent.click(screen.getByRole("link", { name: "Phòng đã lưu" }));
  expect(screen.getByText("Vui lòng đăng nhập để tiếp tục.")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Đăng nhập" }).at(-1)!);
  login();
  await screen.findByText("Chưa tải được phòng đã lưu.");
  click("Thử lại");
  const link = await screen.findByRole("link", { name: "Phòng A" });
  expect(link.getAttribute("href")).toBe("/phong/r1");
  click("Bỏ lưu Phòng A");
  await screen.findByText("Bạn chưa lưu phòng nào.");
  expect(mock.mock.calls[3]).toMatchObject([
    "/api/v1/me/saved-rooms/r1",
    { method: "DELETE", headers: { Authorization: "Bearer memory-only" } },
  ]);
});

it("does not show a successful logout when the API fails and lets the user retry", async () => {
  mock
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(Response.json({ items: [] }))
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  click("Đăng nhập");
  login();
  fireEvent.click(await screen.findByRole("button", { name: "Tài khoản" }));
  choose("Đăng xuất");
  await screen.findByText("Chưa đăng xuất được. Vui lòng thử lại.");
  expect(screen.getByText("/phong/r1?searchId=abc")).toBeTruthy();
  click("Tài khoản");
  choose("Đăng xuất");
  await screen.findByText("Đã đăng xuất");
  // Sign-out navigates after the logout request settles, so wait for it.
  expect(await screen.findByText("/")).toBeTruthy();
});

it("does not send a pending save if the user signs in as a provider", async () => {
  mock.mockResolvedValueOnce(
    Response.json({ ...session, user: { ...session.user, role: "LISTING_PROVIDER" } }),
  );
  click("Lưu");
  login();
  await screen.findByText("Chỉ tài khoản tìm phòng mới có thể lưu phòng.");
  expect(mock).toHaveBeenCalledTimes(1);
  expect(screen.getByText("/phong/r1?searchId=abc")).toBeTruthy();
});
