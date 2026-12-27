import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SavedRoomsProvider } from "@/app/providers/SavedRoomsProvider";
import { ToastProvider } from "@/app/providers/ToastProvider";
import { ReportListing } from "./ReportListing";

type Handler = (url: string, init?: RequestInit) => Promise<Response>;

/** GET answers an empty saved list; POST is answered by `post`. */
function stubApi(post: () => Promise<Response>) {
  const mock = vi.fn<Handler>(async (_url: string, init?: RequestInit) =>
    init?.method === "POST" ? post() : new Response(JSON.stringify({ items: [] })),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

const answer = (status: number) => () =>
  Promise.resolve(new Response(JSON.stringify({ reportId: "r1" }), { status }));

function posts(mock: ReturnType<typeof stubApi>) {
  return mock.mock.calls.filter((call: [string, RequestInit?]) => call[1]?.method === "POST");
}

function view(
  token: string | null,
  onClose: () => void = () => {},
  onLogin: () => void = () => {},
) {
  return render(
    <ToastProvider>
      <SavedRoomsProvider token={token}>
        <ReportListing roomId="room-1" onClose={onClose} onLogin={onLogin} />
      </SavedRoomsProvider>
    </ToastProvider>,
  );
}

const send = () => fireEvent.click(screen.getByRole("button", { name: "Gửi báo cáo" }));
const note = () => screen.getByLabelText<HTMLTextAreaElement>("Ghi chú (không bắt buộc)");
const sentReason = (mock: ReturnType<typeof stubApi>) =>
  JSON.parse(String(posts(mock)[0]?.[1]?.body)) as { reason: string };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ReportListing normal cases", () => {
  it("shows the login prompt to a guest", () => {
    stubApi(answer(201));
    view(null);
    expect(screen.getByText("Đăng nhập để báo cáo")).toBeDefined();
    expect(screen.queryByText("Báo cáo tin đăng")).toBeNull();
  });

  it("shows the report form with four reasons to a logged-in user", () => {
    stubApi(answer(201));
    view("token");
    expect(screen.getByText("Báo cáo tin đăng")).toBeDefined();
    for (const reason of ["Thông tin sai", "Phòng đã cho thuê", "Lừa đảo", "Khác"])
      expect(screen.getByLabelText(reason)).toBeDefined();
  });

  it("calls onLogin when a guest chooses to log in", () => {
    stubApi(answer(201));
    const onLogin = vi.fn();
    view(null, () => {}, onLogin);
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    expect(onLogin).toHaveBeenCalledTimes(1);
  });

  it("sends only the reason when there is no note, then thanks and closes", async () => {
    const api = stubApi(answer(201));
    const onClose = vi.fn();
    view("token", onClose);
    fireEvent.click(screen.getByLabelText("Phòng đã cho thuê"));
    send();
    expect(await screen.findByText("Đã gửi báo cáo. Cảm ơn bạn.")).toBeDefined();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(posts(api)[0]?.[0]).toBe("/api/v1/rooms/room-1/reports");
    expect(sentReason(api)).toEqual({ reason: "Phòng đã cho thuê" });
  });

  it("sends the reason followed by the trimmed note", async () => {
    const api = stubApi(answer(201));
    view("token");
    fireEvent.click(screen.getByLabelText("Lừa đảo"));
    fireEvent.change(note(), { target: { value: "  đòi cọc  " } });
    send();
    await screen.findByText("Đã gửi báo cáo. Cảm ơn bạn.");
    expect(sentReason(api)).toEqual({ reason: "Lừa đảo: đòi cọc" });
  });

  it("calls onClose when the user cancels, without sending anything", () => {
    const api = stubApi(answer(201));
    const onClose = vi.fn();
    view("token", onClose);
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(onClose).toHaveBeenCalled();
    expect(posts(api)).toHaveLength(0);
  });
});

describe("ReportListing boundary cases", () => {
  it("rejects a submit with no reason chosen and sends nothing", () => {
    const api = stubApi(answer(201));
    view("token");
    send();
    expect(screen.getByRole("alert").textContent).toBe("Chọn một lý do.");
    expect(posts(api)).toHaveLength(0);
  });

  it("clears the 'choose a reason' error once a reason is picked", () => {
    stubApi(answer(201));
    view("token");
    send();
    fireEvent.click(screen.getByLabelText("Khác"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("treats a whitespace-only note as empty", async () => {
    const api = stubApi(answer(201));
    view("token");
    fireEvent.click(screen.getByLabelText("Khác"));
    fireEvent.change(note(), { target: { value: "   " } });
    send();
    await screen.findByText("Đã gửi báo cáo. Cảm ơn bạn.");
    expect(sentReason(api)).toEqual({ reason: "Khác" });
  });

  it("limits the note field to 400 characters", () => {
    stubApi(answer(201));
    view("token");
    expect(note().maxLength).toBe(400);
  });

  it("sends a note of exactly 400 characters in full", async () => {
    const api = stubApi(answer(201));
    view("token");
    fireEvent.click(screen.getByLabelText("Khác"));
    fireEvent.change(note(), { target: { value: "a".repeat(400) } });
    send();
    await screen.findByText("Đã gửi báo cáo. Cảm ơn bạn.");
    expect(sentReason(api).reason).toBe(`Khác: ${"a".repeat(400)}`);
  });

  it("starts with no reason selected and an empty note", () => {
    stubApi(answer(201));
    view("token");
    for (const reason of ["Thông tin sai", "Phòng đã cho thuê", "Lừa đảo", "Khác"])
      expect(screen.getByLabelText<HTMLInputElement>(reason).checked).toBe(false);
    expect(note().value).toBe("");
  });

  it("disables the send button while the report is in flight", async () => {
    stubApi(() => new Promise<Response>(() => {}));
    view("token");
    fireEvent.click(screen.getByLabelText("Khác"));
    send();
    const button = await screen.findByRole("button", { name: "Đang gửi…" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("ReportListing error cases", () => {
  it.each([
    [404, "Tin này không còn trống."],
    [409, "Bạn đã báo cáo tin này rồi."],
    [410, "Tin này không còn trống."],
    [429, "Bạn đã đạt giới hạn báo cáo. Thử lại sau."],
    [500, "Chưa gửi được báo cáo. Thử lại nhé."],
  ])("explains a %i answer and keeps the form open", async (status: number, message: string) => {
    stubApi(answer(status));
    const onClose = vi.fn();
    view("token", onClose);
    fireEvent.click(screen.getByLabelText("Khác"));
    send();
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows a generic message when the network is down", async () => {
    stubApi(() => Promise.reject(new TypeError("network down")));
    const onClose = vi.fn();
    view("token", onClose);
    fireEvent.click(screen.getByLabelText("Khác"));
    send();
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Chưa gửi được báo cáo. Thử lại nhé.",
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it("lets the user retry after a failure", async () => {
    stubApi(answer(500));
    view("token");
    fireEvent.click(screen.getByLabelText("Khác"));
    send();
    await screen.findByRole("alert");
    const button = screen.getByRole("button", { name: "Gửi báo cáo" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });

  it("does not show a thank-you toast when sending fails", async () => {
    stubApi(answer(429));
    view("token");
    fireEvent.click(screen.getByLabelText("Khác"));
    send();
    await screen.findByRole("alert");
    expect(screen.queryByText("Đã gửi báo cáo. Cảm ơn bạn.")).toBeNull();
  });
});
