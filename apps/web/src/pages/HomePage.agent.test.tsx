// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomePage } from "./HomePage";

const mocks = vi.hoisted(() => ({
  heroFails: false,
  featuredFails: false,
  howFails: false,
}));

// Children are replaced: only HomePage's own composition is tested.
vi.mock("@/features/search/components/HomeHero", () => ({
  HomeHero: () => {
    if (mocks.heroFails) throw new Error("hero failed");
    return <section data-testid="hero" />;
  },
}));
vi.mock("@/features/search/components/FeaturedRooms", () => ({
  FeaturedRooms: () => {
    if (mocks.featuredFails) throw new Error("featured failed");
    return <section data-testid="featured" />;
  },
}));
vi.mock("@/features/search/components/HowItWorks", () => ({
  HowItWorks: () => {
    if (mocks.howFails) throw new Error("how failed");
    return <section data-testid="how" />;
  },
}));

beforeEach(() => {
  mocks.heroFails = false;
  mocks.featuredFails = false;
  mocks.howFails = false;
});
afterEach(cleanup);

describe("HomePage - normal", () => {
  it("shows the hero, the featured rooms and the how-it-works sections", () => {
    render(<HomePage />);
    expect(screen.getByTestId("hero")).toBeTruthy();
    expect(screen.getByTestId("featured")).toBeTruthy();
    expect(screen.getByTestId("how")).toBeTruthy();
  });

  it("shows the sections in order: hero, featured rooms, how it works", () => {
    const { container } = render(<HomePage />);
    const order = Array.from(container.children).map((el: Element) =>
      el.getAttribute("data-testid"),
    );
    expect(order).toEqual(["hero", "featured", "how"]);
  });
});

describe("HomePage - boundary", () => {
  it("shows each section exactly once", () => {
    render(<HomePage />);
    expect(screen.getAllByTestId("hero")).toHaveLength(1);
    expect(screen.getAllByTestId("featured")).toHaveLength(1);
    expect(screen.getAllByTestId("how")).toHaveLength(1);
  });

  it("adds no extra wrapper or sections around the three parts", () => {
    const { container } = render(<HomePage />);
    expect(container.children).toHaveLength(3);
  });

  it("shows the same page again after being unmounted and rendered anew", () => {
    const first = render(<HomePage />);
    first.unmount();
    const { container } = render(<HomePage />);
    expect(container.children).toHaveLength(3);
  });
});

describe("HomePage - errors", () => {
  it("fails loudly when the hero cannot render", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.heroFails = true;
    expect(() => render(<HomePage />)).toThrow("hero failed");
    spy.mockRestore();
  });

  it("fails loudly when the featured rooms cannot render", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.featuredFails = true;
    expect(() => render(<HomePage />)).toThrow("featured failed");
    spy.mockRestore();
  });

  it("fails loudly when the how-it-works section cannot render", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.howFails = true;
    expect(() => render(<HomePage />)).toThrow("how failed");
    spy.mockRestore();
  });
});
