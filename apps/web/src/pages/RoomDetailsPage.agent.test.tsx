import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountContext } from "@/features/auth/useAccount";
import type { RoomMapDialog } from "@/features/map/components/RoomMapDialog";
import { SavedRoomsContext } from "@/hooks/useSavedRooms";
import { ToastContext } from "@/hooks/useToast";
import { ApiError } from "@/lib/apiError";
import type { TripDestination } from "@/lib/destinations";
import { compareStore, destinationsStore } from "@/services/browserStores";
import type { DestinationCommute } from "@/services/searchApi";
import type { Evaluation } from "@/types/preferences";
import type { Place, Room, RoomDetails } from "@/types/room";
import { RoomDetailsPage } from "./RoomDetailsPage";

type Change = (id: string, next: readonly TripDestination[]) => Promise<{ searchId: string }>;
type Create = (body: { destinations: readonly unknown[] }) => Promise<{ searchId: string }>;

const mocks = vi.hoisted(() => ({
  resource: { status: "loading" } as Record<string, unknown>,
  useRoom: vi.fn<(id: string, searchId: string | null) => void>(),
  reload: vi.fn<() => void>(),
  changeDestinations: vi.fn<Change>(),
  createSearch: vi.fn<Create>(),
  reportRoom: vi.fn<(token: string, roomId: string, reason: string) => Promise<unknown>>(),
  copy: vi.fn<(text: string) => Promise<boolean>>(),
  place: { n: "Nơi mới", a: "Địa chỉ mới", lat: 10.79, lng: 106.71 },
}));

vi.mock("@/hooks/useRooms", () => ({
  useRoomWithDetails: (id: string, searchId: string | null) => {
    mocks.useRoom(id, searchId);
    return { resource: mocks.resource, reload: mocks.reload };
  },
}));
vi.mock("@/services/searchApi", async (importOriginal: () => Promise<object>) => ({
  ...(await importOriginal()),
  changeDestinations: mocks.changeDestinations,
  createSearch: mocks.createSearch,
  reportRoom: mocks.reportRoom,
}));
vi.mock("@/lib/clipboard", () => ({ copyToClipboard: mocks.copy }));
// These load data or draw a Leaflet map, and have their own tests.
vi.mock("@/features/room-details/components/NearbySection", () => ({
  NearbySection: ({ roomId }: { roomId: string }) => <div data-testid="nearby">{roomId}</div>,
}));
vi.mock("@/features/map/components/MiniMap", () => ({
  MiniMap: ({ destination }: { destination: Place | null }) => (
    <div data-testid="mini-map">{destination?.n ?? "none"}</div>
  ),
}));
vi.mock("@/features/map/components/RoomMapDialog", () => ({
  RoomMapDialog: ({ room, onClose, onAddDestination }: ComponentProps<typeof RoomMapDialog>) => (
    <div role="dialog" aria-label="Bản đồ phòng">
      {room.name}
      <button onClick={onClose}>close map</button>
      <button onClick={() => onAddDestination(mocks.place)}>add place</button>
    </div>
  ),
}));

const ROOM_ID = "665f1c2a9b1e4a0012ab3401";
const otherId = (n: number) => `665f1c2a9b1e4a0012ab350${n}`;

const ROOM: Room = {
  id: ROOM_ID,
  name: "Phòng trọ gần trường",
  addr: "12 Võ Văn Ngân",
  district: "Thủ Đức",
  price: 3800000,
  area: 25,
  dims: "5 x 5 m",
  lat: 10.85,
  lng: 106.77,
  amen: [],
  fees: { e: 3500, w: 100000, i: 0, p: 0 },
  dep: 1,
  pros: "",
  cons: "",
  host: "Cô Lan",
  phone: "0900000123",
  images: [],
};

const DETAILS: RoomDetails = {
  typeLabel: "Phòng trọ",
  updatedDate: "20/12/2026",
  updatedTime: "08:30",
  address: "12 Võ Văn Ngân, Thủ Đức",
  facts: [],
  amenities: [{ icon: "ac_unit", label: "Máy lạnh", available: true }],
  rules: [],
  fees: [],
  deposit: "1 tháng",
  host: {
    name: "Cô Lan",
    initial: "L",
    phone: "0900 000 123",
    masked: "0900 *** ***",
    zalo: "",
  },
  source: { name: "Trang tin A", url: "" },
};

const evaluation = (total: number): Evaluation => ({
  total,
  label: "Phù hợp",
  met: 0,
  criteria: [],
});

const destination = (n: string): TripDestination => ({
  n,
  a: `Địa chỉ ${n}`,
  lat: 10.8,
  lng: 106.7,
  priority: 1,
});
const NAMES = ["Trường A", "Trường B", "Trường C"];
const destinationList = (count: number) =>
  NAMES.slice(0, count).map((name: string) => destination(name));

const trip = (target: TripDestination): DestinationCommute => ({
  destination: target,
  commute: {
    km: 3.3,
    moto: { min: 11, km: 4.5, estimated: false },
    walk: { min: 56, estimated: false },
    bus: { min: 26, route: "93" },
    metro: null,
  },
});

interface Loaded {
  room?: Partial<Room>;
  details?: Partial<RoomDetails>;
  evaluation?: Evaluation | null;
  destinations?: TripDestination[];
}

function available({ room, details, evaluation: score = null, destinations = [] }: Loaded = {}) {
  mocks.resource = {
    status: "ready",
    data: {
      kind: "available",
      room: { ...ROOM, ...room },
      details: { ...DETAILS, ...details },
      evaluation: score,
      destinations,
      commutes: destinations.map(trip),
    },
  };
}

const notify = vi.fn<(message: string) => void>();
const toggleSave = vi.fn<(id: string) => void>();
const openAccount = vi.fn<(view: string) => void>();

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}

interface Session {
  token?: string | null;
  saved?: boolean;
}

const tree = (path: string, { token = null, saved = false }: Session = {}) => (
  <MemoryRouter initialEntries={[path]}>
    <ToastContext.Provider value={{ notify }}>
      <AccountContext.Provider
        value={{
          busy: false,
          logout: async () => {},
          changePassword: async () => {},
          token,
          user: null,
          open: openAccount,
          expire: () => {},
          isSaved: () => saved,
          toggleSave,
        }}
      >
        <SavedRoomsContext.Provider
          value={{
            token,
            items: null,
            failed: false,
            reload: () => {},
            isSaved: (id: string) => saved && id === ROOM_ID,
            toggle: toggleSave,
            askLogin: () => {},
          }}
        >
          <Routes>
            <Route path="/phong/:id" element={<RoomDetailsPage />} />
            <Route path="*" element={null} />
          </Routes>
          <Where />
        </SavedRoomsContext.Provider>
      </AccountContext.Provider>
    </ToastContext.Provider>
  </MemoryRouter>
);

const PATH = `/phong/${ROOM_ID}`;
const open = (path = PATH, session?: Session) => render(tree(path, session));

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const aside = () => within(screen.getByRole("complementary", { name: "Tóm tắt phòng" }));
const clickAside = (name: string) => fireEvent.click(aside().getByRole("button", { name }));
const where = () => new URL(screen.getByTestId("where").textContent ?? "", "http://test.local");
const dialog = (name: string) => screen.queryByRole("dialog", { name });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.resource = { status: "loading" };
  mocks.copy.mockResolvedValue(true);
  mocks.changeDestinations.mockResolvedValue({ searchId: "s2" });
  mocks.createSearch.mockResolvedValue({ searchId: "s-new" });
  mocks.reportRoom.mockResolvedValue({ reportId: "rep1" });
  compareStore.set([]);
  destinationsStore.set([]);
});

afterEach(cleanup);

describe("RoomDetailsPage - normal", () => {
  it("loads the room in the address together with its search", () => {
    open(`${PATH}?searchId=s1`);
    expect(mocks.useRoom).toHaveBeenCalledWith(ROOM_ID, "s1");
  });

  it("loads the room without a search when the address has none", () => {
    open();
    expect(mocks.useRoom).toHaveBeenCalledWith(ROOM_ID, null);
  });

  it("shows a placeholder while the room is loading", () => {
    open();
    expect(screen.getByRole("status", { name: "Đang tải thông tin phòng" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("shows the room name and every main section", () => {
    available();
    open();
    expect(screen.getByRole("heading", { level: 1, name: ROOM.name })).toBeTruthy();
    for (const title of [
      "Chấm điểm phù hợp",
      "Thời gian di chuyển",
      "Tiện nghi",
      "Chi phí hằng tháng",
      "Tiện ích quanh phòng",
      "Vị trí",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeTruthy();
    }
    expect(screen.getByText("Máy lạnh")).toBeTruthy();
    expect(screen.getByTestId("nearby").textContent).toBe(ROOM_ID);
  });

  it("links back to the same search with its sentence and filters", () => {
    available();
    open(`${PATH}?searchId=s1&q=gan+truong&filters=wifi`);
    const href = screen.getByRole("link", { name: /Quay lại kết quả/ }).getAttribute("href");
    const url = new URL(href ?? "", "http://test.local");
    expect(url.pathname).toBe("/tim-phong");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      searchId: "s1",
      q: "gan truong",
      filters: "wifi",
    });
  });

  it("adds the room to the comparison, then removes it", () => {
    available();
    open();
    clickAside("Thêm vào so sánh");
    expect(compareStore.getSnapshot()).toEqual([ROOM_ID]);
    expect(notify).toHaveBeenLastCalledWith("Đã thêm vào so sánh");
    clickAside("Đã thêm vào so sánh");
    expect(compareStore.getSnapshot()).toEqual([]);
    expect(notify).toHaveBeenLastCalledWith("Đã bỏ khỏi so sánh");
  });

  it("saves this room when Save is clicked", () => {
    available();
    open();
    clickAside("Lưu");
    expect(toggleSave).toHaveBeenCalledTimes(1);
    expect(toggleSave).toHaveBeenCalledWith(ROOM_ID);
  });

  it("shows that the room is already saved", () => {
    available();
    open(PATH, { token: "t", saved: true });
    expect(aside().getByRole("button", { name: "Đã lưu" })).toBeTruthy();
  });

  it("reveals the host phone number on request", () => {
    available();
    open();
    expect(screen.queryByText("0900 000 123")).toBeNull();
    click("Hiện số 0900 *** ***");
    expect(screen.getByRole("button", { name: "0900 000 123" })).toBeTruthy();
  });

  it("copies the page link when sharing", async () => {
    available();
    open();
    click("Chia sẻ phòng");
    await waitFor(() => expect(notify).toHaveBeenCalledWith("Đã sao chép liên kết"));
    expect(mocks.copy).toHaveBeenCalledWith(window.location.href);
  });

  it("copies the room address", async () => {
    available();
    open();
    click("Sao chép địa chỉ");
    await waitFor(() => expect(notify).toHaveBeenCalledWith("Đã sao chép địa chỉ"));
    expect(mocks.copy).toHaveBeenCalledWith(DETAILS.address);
  });

  it("opens and closes the large map", () => {
    available();
    open();
    expect(dialog("Bản đồ phòng")).toBeNull();
    click("Xem bản đồ lớn");
    expect(dialog("Bản đồ phòng")).toBeTruthy();
    click("close map");
    expect(dialog("Bản đồ phòng")).toBeNull();
  });

  it("saves a removed destination and moves to the updated search, keeping the query", async () => {
    available({ destinations: destinationList(2) });
    open(`${PATH}?searchId=s1&q=abc&filters=wifi`);
    click("Bỏ điểm đến Trường A");
    // The message is sent just before the new address renders, so wait for the address itself.
    await waitFor(() =>
      expect(Object.fromEntries(where().searchParams)).toEqual({
        searchId: "s2",
        q: "abc",
        filters: "wifi",
      }),
    );
    expect(where().pathname).toBe(PATH);
    expect(notify).toHaveBeenCalledWith("Đã cập nhật điểm đến");
    expect(mocks.changeDestinations).toHaveBeenCalledWith("s1", [destination("Trường B")]);
    expect(mocks.reload).not.toHaveBeenCalled();
  });

  it("reloads the room when the updated search keeps the same id", async () => {
    mocks.changeDestinations.mockResolvedValue({ searchId: "s1" });
    available({ destinations: destinationList(1) });
    open(`${PATH}?searchId=s1`);
    click("Bỏ điểm đến Trường A");
    await waitFor(() => expect(mocks.reload).toHaveBeenCalledTimes(1));
    expect(where().searchParams.get("searchId")).toBe("s1");
  });

  it("creates a search when a destination is added from the map without one", async () => {
    available();
    open();
    click("Xem bản đồ lớn");
    click("add place");
    await waitFor(() => expect(where().searchParams.get("searchId")).toBe("s-new"));
    expect(mocks.createSearch).toHaveBeenCalledTimes(1);
    expect(mocks.createSearch.mock.calls[0]?.[0].destinations).toHaveLength(1);
    expect(mocks.changeDestinations).not.toHaveBeenCalled();
    expect(destinationsStore.getSnapshot()).toEqual([{ ...mocks.place, priority: 1 }]);
  });

  it("lets a signed-in user report this room", async () => {
    available();
    open(PATH, { token: "t" });
    click("Báo cáo tin");
    fireEvent.click(screen.getByRole("radio", { name: "Lừa đảo" }));
    click("Gửi báo cáo");
    await waitFor(() => expect(dialog("Báo cáo tin đăng")).toBeNull());
    expect(mocks.reportRoom).toHaveBeenCalledWith("t", ROOM_ID, "Lừa đảo");
  });

  it("sends a guest to log in and then opens the report form", () => {
    available();
    const view = open();
    click("Báo cáo tin");
    click("Đăng nhập");
    expect(openAccount).toHaveBeenCalledWith("login");
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(tree(PATH, { token: "t" }));
    expect(dialog("Báo cáo tin đăng")).toBeTruthy();
  });

  it("waits for the map to close before giving the report form back", () => {
    available();
    const view = open();
    click("Báo cáo tin");
    click("Đăng nhập");
    click("Xem bản đồ lớn");
    view.rerender(tree(PATH, { token: "t" }));
    expect(dialog("Báo cáo tin đăng")).toBeNull();
    click("close map");
    expect(dialog("Báo cáo tin đăng")).toBeTruthy();
  });
});

describe("RoomDetailsPage - boundary", () => {
  // Short ids 1 to 14 are the old numbers of the seed rooms.
  it.each<[string, string]>([
    ["0", "0"],
    ["1", "65f0c0de0000000000000001"],
    ["2", "65f0c0de0000000000000002"],
    ["13", "65f0c0de000000000000000d"],
    ["14", "65f0c0de000000000000000e"],
    ["15", "15"],
  ])("reads the room number %s in the address as id %s", (value: string, expected: string) => {
    open(`/phong/${value}`);
    expect(mocks.useRoom).toHaveBeenCalledWith(expected, null);
  });

  it.each([0, 1, 99, 100])("shows a score of %i in the sidebar", (total: number) => {
    available({ evaluation: evaluation(total) });
    open();
    expect(aside().getByLabelText(`Điểm phù hợp ${total} trên 100`)).toBeTruthy();
  });

  it("shows no score and asks for criteria when there is no evaluation", () => {
    available({ evaluation: null });
    open();
    expect(screen.queryByLabelText(/Điểm phù hợp/)).toBeNull();
    expect(screen.getByRole("link", { name: "Đặt tiêu chí ưu tiên" })).toBeTruthy();
  });

  it("hides the rules section when there are zero rules", () => {
    available({ details: { rules: [] } });
    open();
    expect(screen.queryByRole("heading", { name: "Nội quy" })).toBeNull();
  });

  it.each([1, 2])("lists all rules when there are %i", (count: number) => {
    const rules = ["Không hút thuốc", "Không nuôi thú"].slice(0, count);
    available({ details: { rules } });
    open();
    const section = screen.getByRole("heading", { name: "Nội quy" }).closest("section");
    const items = within(section as HTMLElement).getAllByRole("listitem");
    expect(items.map((item: HTMLElement) => item.textContent)).toEqual(rules);
  });

  it("shows no photo when the room has zero images", () => {
    available({ room: { images: [] } });
    const { container } = open();
    expect(container.querySelector("img")).toBeNull();
  });

  it.each([1, 2])("shows the first photo when the room has %i images", (count: number) => {
    available({ room: { images: ["/a.webp", "/b.webp"].slice(0, count) } });
    const { container } = open();
    expect(
      container.querySelector('[data-test="room-gallery-preview"] img')?.getAttribute("src"),
    ).toBe("/a.webp");
    expect(container.querySelectorAll('[data-test="room-gallery-thumbnail"]').length).toBe(
      count > 1 ? count : 0,
    );
  });

  it("adds a 4th room to the comparison (max)", () => {
    compareStore.set([1, 2, 3].map(otherId));
    available();
    open();
    clickAside("Thêm vào so sánh");
    expect(compareStore.getSnapshot()).toEqual([...[1, 2, 3].map(otherId), ROOM_ID]);
  });

  it("refuses a 5th room in the comparison (max + 1)", () => {
    const full = [1, 2, 3, 4].map(otherId);
    compareStore.set(full);
    available();
    open();
    clickAside("Thêm vào so sánh");
    expect(compareStore.getSnapshot()).toEqual(full);
    expect(notify).toHaveBeenCalledWith("Chỉ so sánh tối đa 4 phòng");
  });

  it.each<[number, string]>([
    [0, "none"],
    [1, "Trường A"],
    [3, "Trường A"],
  ])("previews the first of %i destinations on the small map", (count: number, name: string) => {
    available({ destinations: destinationList(count) });
    open();
    expect(screen.getByTestId("mini-map").textContent).toBe(name);
  });

  it("adds a 3rd destination from the map (max)", async () => {
    available({ destinations: destinationList(2) });
    open(`${PATH}?searchId=s1`);
    click("Xem bản đồ lớn");
    click("add place");
    await waitFor(() => expect(notify).toHaveBeenCalledWith("Đã cập nhật điểm đến"));
    expect(mocks.changeDestinations).toHaveBeenCalledWith("s1", [
      ...destinationList(2),
      { ...mocks.place, priority: 1 },
    ]);
  });

  it("refuses a 4th destination from the map (max + 1)", () => {
    available({ destinations: destinationList(3) });
    open(`${PATH}?searchId=s1`);
    click("Xem bản đồ lớn");
    click("add place");
    expect(mocks.changeDestinations).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledWith(
      "Tối đa 3 điểm đến. Hãy xóa một điểm trước khi thêm điểm mới.",
    );
  });
});

describe("RoomDetailsPage - errors", () => {
  it.each<[string, string]>([
    ["rented", "Phòng này đã được thuê."],
    ["missing", "Không tìm thấy phòng này. Có thể tin đăng đã được gỡ."],
  ])("explains a %s room and returns to the same search", (kind: string, message: string) => {
    mocks.resource = { status: "ready", data: { kind } };
    open(`${PATH}?searchId=s1&q=abc`);
    expect(screen.getByText(message)).toBeTruthy();
    click("Quay lại tìm phòng");
    expect(where().pathname).toBe("/tim-phong");
    expect(Object.fromEntries(where().searchParams)).toEqual({ searchId: "s1", q: "abc" });
  });

  it("returns to a plain search page when a missing room has no search", () => {
    mocks.resource = { status: "ready", data: { kind: "missing" } };
    open();
    click("Quay lại tìm phòng");
    expect(where().pathname + where().search).toBe("/tim-phong");
  });

  it.each<[string, unknown, string]>([
    ["the network fails", new TypeError("Failed to fetch"), "Chưa tải được chi tiết phòng."],
    ["the server fails", new ApiError(500), "Chưa tải được chi tiết phòng."],
    [
      "the request is invalid",
      new ApiError(400),
      "Yêu cầu chưa hợp lệ. Kiểm tra lại điều kiện tìm rồi thử lại.",
    ],
  ])("offers to reload when %s", (_case: string, error: unknown, message: string) => {
    mocks.resource = { status: "error", error };
    open();
    expect(screen.getByText(message)).toBeTruthy();
    click("Tải lại");
    expect(mocks.reload).toHaveBeenCalledTimes(1);
    expect(where().pathname).toBe(PATH);
  });

  it.each(["Chia sẻ phòng", "Sao chép địa chỉ"])(
    "tells the user to copy by hand when the browser refuses: %s",
    async (name: string) => {
      mocks.copy.mockResolvedValue(false);
      available();
      open();
      click(name);
      await waitFor(() =>
        expect(notify).toHaveBeenCalledWith("Không sao chép được, hãy chọn và sao chép thủ công"),
      );
      expect(notify).toHaveBeenCalledTimes(1);
    },
  );

  it("keeps the current search when saving a destination fails", async () => {
    mocks.changeDestinations.mockRejectedValue(new TypeError("Failed to fetch"));
    available({ destinations: destinationList(1) });
    open(`${PATH}?searchId=s1`);
    click("Bỏ điểm đến Trường A");
    await waitFor(() =>
      expect(notify).toHaveBeenCalledWith("Chưa cập nhật được điểm đến. Vui lòng thử lại."),
    );
    expect(where().searchParams.get("searchId")).toBe("s1");
    expect(mocks.reload).not.toHaveBeenCalled();
    const remove = screen.getByRole("button", { name: "Bỏ điểm đến Trường A" });
    expect((remove as HTMLButtonElement).disabled).toBe(false);
  });

  it("locks the destinations while a change is being saved", async () => {
    let finish: (value: { searchId: string }) => void = () => {};
    mocks.changeDestinations.mockReturnValue(
      new Promise((resolve: (value: { searchId: string }) => void) => {
        finish = resolve;
      }),
    );
    available({ destinations: destinationList(2) });
    open(`${PATH}?searchId=s1`);
    click("Bỏ điểm đến Trường A");
    const other = screen.getByRole("button", { name: "Bỏ điểm đến Trường B" });
    expect((other as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(other);
    expect(mocks.changeDestinations).toHaveBeenCalledTimes(1);
    await act(async () => finish({ searchId: "s2" }));
    expect((other as HTMLButtonElement).disabled).toBe(false);
  });

  it("does not save a place from the map that is already a destination", () => {
    available({ destinations: [{ ...mocks.place, priority: 1 }] });
    open(`${PATH}?searchId=s1`);
    click("Xem bản đồ lớn");
    click("add place");
    expect(mocks.changeDestinations).not.toHaveBeenCalled();
    expect(mocks.createSearch).not.toHaveBeenCalled();
  });

  it("does not open the report form later when the guest gave up logging in", () => {
    available();
    const view = open();
    click("Báo cáo tin");
    click("Đóng");
    expect(openAccount).not.toHaveBeenCalled();
    view.rerender(tree(PATH, { token: "t" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the report form open with a reason when sending fails", async () => {
    mocks.reportRoom.mockRejectedValue(new ApiError(409, "DUPLICATE_REPORT"));
    available();
    open(PATH, { token: "t" });
    click("Báo cáo tin");
    fireEvent.click(screen.getByRole("radio", { name: "Khác" }));
    click("Gửi báo cáo");
    expect((await screen.findByRole("alert")).textContent).toBe("Bạn đã báo cáo tin này rồi.");
    expect(dialog("Báo cáo tin đăng")).toBeTruthy();
  });
});
