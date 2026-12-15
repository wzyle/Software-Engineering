import { CARDS } from "../support/helpers";
const confirm = () => cy.contains('[role="dialog"] button', "Xác nhận").click();
describe("HM-52 shared components and browser services", () => {
  it("keeps ambiguous destinations open until the seeker chooses and then allows removing the place", () => {
    cy.openResults();
    cy.openPlaceDialog();
    confirm();
    cy.contains("Nhập tên địa điểm hoặc địa chỉ.").should("be.visible");
    const results = ["Campus North", "Campus South"].map((name) => ({
      name,
      address: "Q5",
      lat: 10.762,
      lng: 106.682,
    }));
    cy.intercept("GET", "**/places/suggest*", results);
    cy.get('[role="dialog"] input').type("Campus");
    confirm();
    cy.contains("Có nhiều địa điểm khớp").should("be.visible");
    cy.contains('[role="dialog"] button', "Campus North").click();
    cy.intercept("PUT", "**/destinations").as("update");
    confirm();
    cy.wait("@update").its("response.statusCode").should("eq", 200);
    cy.get('[aria-label="Mức ưu tiên của Campus North"]').select("3");
    cy.wait("@update").its("response.statusCode").should("eq", 200);
    cy.get('[aria-label="Bỏ điểm đến Campus North"]').click();
    cy.wait("@update").its("response.statusCode").should("eq", 200);
    cy.contains("1/3 điểm đến").should("not.exist");
  });
  it("recovers from a failed lookup and distinguishes an empty response", () => {
    cy.openResults();
    cy.openPlaceDialog();
    cy.intercept("GET", "**/places/suggest*", { statusCode: 503 });
    cy.get('[role="dialog"] input').type("X");
    confirm();
    cy.contains("Chưa tải được địa điểm").should("be.visible");
    cy.intercept("GET", "**/places/suggest*", []);
    confirm();
    cy.contains("Chưa tìm thấy địa điểm").should("be.visible");
  });
  it("restores valid local settings after reload and ignores stale data", () => {
    cy.visit("/tim-phong", {
      onBeforeLoad(win) {
        win.localStorage.setItem(
          "homie-dests",
          JSON.stringify([
            null,
            {},
            { n: "Campus", a: "Q5", lat: 10.762, lng: 106.682, priority: 2 },
          ]),
        );
        win.localStorage.setItem("homie-cmp-ids", JSON.stringify([1, 1, null, "bad"]));
        win.localStorage.setItem(
          "homie-place-history",
          JSON.stringify([{ n: "Library", a: "Q5", lat: 10.762, lng: 106.682 }]),
        );
        win.sessionStorage.setItem(
          "homie-prefs",
          JSON.stringify({ budget: 3500000, budgetEdited: true, importance: { budget: "Cao" } }),
        );
        win.sessionStorage.setItem(
          "homie-applied",
          JSON.stringify({ budget: 3500000, destination: "Campus#2" }),
        );
      },
    });
    cy.get('[aria-label="Mức ưu tiên của Campus"]').should("have.value", "2");
    cy.openPlaceDialog();
    cy.contains('[role="dialog"] button', "Library").should("exist");
    cy.contains('[role="dialog"] button', "Xóa lịch sử").click();
    cy.contains('[role="dialog"] button', "Library").should("not.exist");
  });
  it("copies the current room URL and shows the original listing", () => {
    cy.openResults();
    cy.get(CARDS).first().contains("a", "Xem chi tiết").click();
    cy.window().then((win) =>
      Object.defineProperty(win.navigator, "clipboard", {
        configurable: true,
        value: { writeText: cy.stub().resolves().as("copy") },
      }),
    );
    cy.get('[aria-label="Chia sẻ phòng"]').click();
    cy.url().then((url) => cy.get("@copy").should("have.been.calledWith", url));
    cy.get("h1").should("be.visible");
  });
});
