// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CriterionScore, Evaluation, MatchLabel } from "@/types/preferences";
import { ScoreSection } from "./ScoreSection";

const PROMPT = "Đặt điểm đến và tiêu chí ưu tiên để xem phân tích";
const DISCLAIMER = "Điểm được tính tự động theo tiêu chí bạn đặt, chỉ để tham khảo";

const crit = (
  key: CriterionScore["key"],
  label: string,
  score: number,
  reason = `Lý do ${label}`,
): CriterionScore => ({
  key,
  label,
  icon: `icon-${key}`,
  score,
  raw: score,
  importance: "Vừa",
  reason,
});

const BUDGET = crit("budget", "Ngân sách", 9);
const COMMUTE = crit("commute", "Di chuyển", 7);
const QUIET = crit("quiet", "Yên tĩnh", 4);
const TRAFFIC = crit("traffic", "Giao thông", 8);

const evaluation = (over: Partial<Evaluation> = {}): Evaluation => ({
  total: 76,
  label: "Phù hợp",
  met: 3,
  criteria: [BUDGET, COMMUTE, QUIET, TRAFFIC],
  ...over,
});

const show = (value: Evaluation | null) =>
  render(
    <MemoryRouter>
      <ScoreSection evaluation={value} />
    </MemoryRouter>,
  );

const bar = (label: string) => screen.getByRole("progressbar", { name: label });
const fillWidth = (label: string) =>
  (bar(label).firstElementChild as HTMLElement | null)?.style.width;
const metText = (met: number, count: number) => `Đáp ứng ${met}/${count} tiêu chí ưu tiên của bạn`;

const consoleError = vi.spyOn(console, "error");

beforeEach(() => {
  consoleError.mockReset();
});

afterEach(cleanup);

describe("ScoreSection - normal", () => {
  it("shows the total score out of 100 and how many criteria are met", () => {
    show(evaluation());
    expect(screen.getByLabelText("Điểm phù hợp 76 trên 100").textContent).toBe("76/100");
    expect(screen.getByText(metText(3, 4))).toBeTruthy();
  });

  it.each<MatchLabel>(["Rất phù hợp", "Phù hợp", "Tạm được"])(
    "shows the match label %s",
    (label: MatchLabel) => {
      show(evaluation({ label }));
      expect(screen.getByText(label)).toBeTruthy();
    },
  );

  it("shows one progress bar per criterion, in the given order", () => {
    show(evaluation());
    const labels = screen
      .getAllByRole("progressbar")
      .map((item: HTMLElement) => item.getAttribute("aria-label"));
    expect(labels).toEqual(["Ngân sách", "Di chuyển", "Yên tĩnh", "Giao thông"]);
  });

  it("shows the label, icon, score and reason of a criterion", () => {
    show(evaluation({ criteria: [BUDGET] }));
    expect(screen.getByText("Ngân sách")).toBeTruthy();
    expect(screen.getByText("icon-budget").getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("9/10")).toBeTruthy();
    expect(screen.getByText("Lý do Ngân sách")).toBeTruthy();
  });

  it("tells the user the score is only a reference and hides the prompt", () => {
    show(evaluation());
    expect(screen.getByText(DISCLAIMER)).toBeTruthy();
    expect(screen.queryByText(PROMPT)).toBeNull();
  });

  it("replaces the prompt with the score once criteria are applied", () => {
    const { rerender } = show(null);
    expect(screen.getByText(PROMPT)).toBeTruthy();
    rerender(
      <MemoryRouter>
        <ScoreSection evaluation={evaluation()} />
      </MemoryRouter>,
    );
    expect(screen.queryByText(PROMPT)).toBeNull();
    expect(screen.getByText("76/100")).toBeTruthy();
  });
});

describe("ScoreSection - boundary", () => {
  it.each([0, 1, 99, 100])("shows a total of %i out of 100", (total: number) => {
    show(evaluation({ total }));
    expect(screen.getByLabelText(`Điểm phù hợp ${total} trên 100`)).toBeTruthy();
  });

  it.each<[number, string]>([
    [0, "0%"],
    [1, "10%"],
    [9, "90%"],
    [10, "100%"],
  ])("fills the bar for a criterion score of %i to %s", (score: number, width: string) => {
    show(evaluation({ criteria: [{ ...QUIET, score }] }));
    const item = bar("Yên tĩnh");
    expect(item.getAttribute("aria-valuenow")).toBe(String(score));
    expect(item.getAttribute("aria-valuemin")).toBe("0");
    expect(item.getAttribute("aria-valuemax")).toBe("10");
    expect(fillWidth("Yên tĩnh")).toBe(width);
    expect(screen.getByText(`${score}/10`)).toBeTruthy();
  });

  it.each([0, 1, 3, 4])("shows %i of 4 criteria met", (met: number) => {
    show(evaluation({ met }));
    expect(screen.getByText(metText(met, 4))).toBeTruthy();
  });

  it("shows the total but no bars when the criteria list is empty", () => {
    show(evaluation({ met: 0, criteria: [] }));
    expect(screen.getByText("76/100")).toBeTruthy();
    expect(screen.getByText(metText(0, 0))).toBeTruthy();
    expect(screen.queryAllByRole("progressbar")).toHaveLength(0);
  });

  it("shows a single criterion", () => {
    show(evaluation({ met: 1, criteria: [BUDGET] }));
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByText(metText(1, 1))).toBeTruthy();
  });

  it("treats an evaluation with a total of zero as a score, not as missing", () => {
    show(evaluation({ total: 0, met: 0, label: "Tạm được" }));
    expect(screen.getByText("0/100")).toBeTruthy();
    expect(screen.queryByText(PROMPT)).toBeNull();
  });
});

describe("ScoreSection - errors", () => {
  it("shows only the prompt when there is no evaluation", () => {
    show(null);
    expect(screen.getByText(PROMPT)).toBeTruthy();
    expect(screen.queryAllByRole("progressbar")).toHaveLength(0);
    expect(screen.queryByText(DISCLAIMER)).toBeNull();
  });

  it("links the prompt to the priority criteria on the search page", () => {
    show(null);
    const link = screen.getByRole("link", { name: "Đặt tiêu chí ưu tiên" });
    expect(link.getAttribute("href")).toBe("/tim-phong#prefs");
  });

  // Scores are documented as 0-10. How a bad score looks is not, so only its neighbours are checked.
  it.each([-1, 11, Number.NaN])(
    "keeps the other criteria correct when one score is invalid (%d)",
    (score: number) => {
      show(evaluation({ criteria: [{ ...QUIET, score }, BUDGET] }));
      expect(bar("Ngân sách").getAttribute("aria-valuenow")).toBe("9");
      expect(fillWidth("Ngân sách")).toBe("90%");
      expect(screen.getByText("Lý do Yên tĩnh")).toBeTruthy();
    },
  );

  it("still shows the score of a criterion whose reason is empty", () => {
    show(evaluation({ criteria: [{ ...BUDGET, reason: "" }] }));
    expect(screen.getByText("9/10")).toBeTruthy();
    expect(bar("Ngân sách")).toBeTruthy();
  });

  it("shows markup in a reason as plain text", () => {
    const reason = "<img src=x> gần chợ";
    const { container } = show(evaluation({ criteria: [{ ...BUDGET, reason }] }));
    expect(screen.getByText(reason)).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });

  it("renders valid data without any React warning", () => {
    show(evaluation());
    expect(consoleError).not.toHaveBeenCalled();
  });
});
