// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { CompareResponse } from "@/services/searchApi";
import type { Room } from "@/types/room";
import { AiSummary } from "./AiSummary";

type Summary = NonNullable<CompareResponse["summary"]>;

const DISCLAIMER = "Nhận xét do AI viết, chỉ để tham khảo";
const EXPLANATION = "Phòng An gần trường và có giá hợp lý.";

function makeRoom(id: string, name: string): Room {
  return {
    id,
    name,
    addr: "12 Lê Lợi",
    district: "Quận 1",
    price: 3800000,
    area: 25,
    dims: "5x5",
    lat: 10,
    lng: 106,
    amen: [],
    fees: { e: null, w: null, i: null, p: null },
    dep: 1,
    pros: "",
    cons: "",
    host: "A",
    phone: "0900000000",
    images: [],
  };
}

const AN = makeRoom("r1", "Phòng An");
const BINH = makeRoom("r2", "Phòng Bình");
const CHI = makeRoom("r3", "Phòng Chi");
const DUNG = makeRoom("r4", "Phòng Dung");

// The component has no network, database or clock dependency, so its props are the only input.
function show(patch: Partial<Summary> = {}, rooms: readonly Room[] = [AN, BINH, CHI]) {
  const summary: Summary = {
    bestOverall: "r1",
    bestPrice: "r2",
    bestCommute: "r3",
    explanation: EXPLANATION,
    ...patch,
  };
  return render(<AiSummary rooms={rooms} summary={summary} />);
}

const rowTexts = () =>
  screen.queryAllByRole("listitem").map((item: HTMLElement) => item.textContent);

afterEach(cleanup);

describe("AiSummary - normal", () => {
  it("shows the comparison result heading", () => {
    show();
    expect(screen.getByRole("heading", { level: 2, name: "Kết quả so sánh" })).toBeTruthy();
  });

  it("names the winner of each category when three different rooms win", () => {
    show();
    expect(rowTexts()).toEqual([
      "Phù hợp nhất · Phòng An",
      "Giá thấp nhất · Phòng Bình",
      "Di chuyển nhanh nhất · Phòng Chi",
    ]);
  });

  it("matches winners by room id, whatever the order of the rooms", () => {
    show({}, [CHI, AN, BINH]);
    expect(rowTexts()).toEqual([
      "Phù hợp nhất · Phòng An",
      "Giá thấp nhất · Phòng Bình",
      "Di chuyển nhanh nhất · Phòng Chi",
    ]);
  });

  it("repeats the room name when one room wins every category", () => {
    show({ bestOverall: "r2", bestPrice: "r2", bestCommute: "r2" });
    expect(rowTexts()).toEqual([
      "Phù hợp nhất · Phòng Bình",
      "Giá thấp nhất · Phòng Bình",
      "Di chuyển nhanh nhất · Phòng Bình",
    ]);
  });

  it("shows the explanation with a note that AI wrote it", () => {
    show();
    expect(screen.getByText(EXPLANATION)).toBeTruthy();
    expect(screen.getByText(DISCLAIMER)).toBeTruthy();
  });
});

describe("AiSummary - boundary", () => {
  it("shows no winners when the room list is empty", () => {
    show({}, []);
    expect(rowTexts()).toEqual([]);
    expect(screen.getByRole("heading", { name: "Kết quả so sánh" })).toBeTruthy();
  });

  it("shows only the category whose winner is in a list of one room", () => {
    show({}, [BINH]);
    expect(rowTexts()).toEqual(["Giá thấp nhất · Phòng Bình"]);
  });

  it("names the winners among two rooms, the fewest that can be compared", () => {
    show({ bestCommute: "r1" }, [AN, BINH]);
    expect(rowTexts()).toEqual([
      "Phù hợp nhất · Phòng An",
      "Giá thấp nhất · Phòng Bình",
      "Di chuyển nhanh nhất · Phòng An",
    ]);
  });

  it("finds the first and the last of four rooms, the most that can be compared", () => {
    show({ bestOverall: "r4", bestPrice: "r1", bestCommute: "r4" }, [AN, BINH, CHI, DUNG]);
    expect(rowTexts()).toEqual([
      "Phù hợp nhất · Phòng Dung",
      "Giá thấp nhất · Phòng An",
      "Di chuyển nhanh nhất · Phòng Dung",
    ]);
  });

  it("hides both the explanation and the AI note when the explanation is empty", () => {
    const { container } = show({ explanation: "" });
    expect(screen.queryByText(DISCLAIMER)).toBeNull();
    expect(container.querySelectorAll("p")).toHaveLength(0);
  });

  it("shows an explanation of a single character with the AI note", () => {
    show({ explanation: "A" });
    expect(screen.getByText("A")).toBeTruthy();
    expect(screen.getByText(DISCLAIMER)).toBeTruthy();
  });
});

describe("AiSummary - errors", () => {
  it("leaves out the best match when the search was not analyzed", () => {
    show({ bestOverall: null });
    expect(rowTexts()).toEqual(["Giá thấp nhất · Phòng Bình", "Di chuyển nhanh nhất · Phòng Chi"]);
  });

  it("shows only the price winner when the search has no destination", () => {
    show({ bestOverall: null, bestCommute: null, explanation: null });
    expect(rowTexts()).toEqual(["Giá thấp nhất · Phòng Bình"]);
  });

  it("keeps the winners but hides the AI text when the AI gave no explanation", () => {
    const { container } = show({ explanation: null });
    expect(rowTexts()).toHaveLength(3);
    expect(screen.queryByText(DISCLAIMER)).toBeNull();
    expect(container.querySelectorAll("p")).toHaveLength(0);
  });

  it("leaves out a winner whose id matches none of the rooms", () => {
    show({ bestPrice: "missing" });
    expect(rowTexts()).toEqual(["Phù hợp nhất · Phòng An", "Di chuyển nhanh nhất · Phòng Chi"]);
  });

  it("still shows the explanation when no winner can be found", () => {
    show({ bestOverall: "x", bestPrice: "y", bestCommute: "z" });
    expect(rowTexts()).toEqual([]);
    expect(screen.getByText(EXPLANATION)).toBeTruthy();
  });

  it("shows markup in the explanation and room name as plain text", () => {
    const { container } = show({ explanation: "<img src=x> tốt" }, [
      makeRoom("r1", "<script>1</script>"),
    ]);
    expect(screen.getByText("<img src=x> tốt")).toBeTruthy();
    expect(rowTexts()).toEqual(["Phù hợp nhất · <script>1</script>"]);
    expect(container.querySelector("img, script")).toBeNull();
  });
});
