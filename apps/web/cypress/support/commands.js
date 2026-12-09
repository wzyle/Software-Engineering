// Shared steps. The web app has no data-test attributes,
// so the tests select by role, aria-label and visible text.
import { CARDS, BUDGET_LABEL, BACH_KHOA } from "./helpers";

Cypress.Commands.add("openResults", () => {
  cy.intercept("POST", "**/api/v1/searches").as("search");
  cy.visit("/tim-phong");
  cy.wait("@search");
  cy.get(CARDS).should("have.length.greaterThan", 4);
});

Cypress.Commands.add("searchFromHome", (query) => {
  cy.visit("/");
  cy.get('textarea[aria-label="Mô tả phòng bạn muốn tìm"]').type(query);
  cy.contains("button", "Tìm phòng").click();
  cy.location("search").should("include", "searchId=");
});

Cypress.Commands.add("budgetBox", () =>
  cy
    .contains("label", BUDGET_LABEL)
    .invoke("attr", "for")
    .then((id) => cy.get(`[id="${id}"]`)),
);

Cypress.Commands.add("openPlaceDialog", () => {
  cy.contains("button", /Đặt nơi đi học\/đi làm|Thêm điểm đến/).click();
  cy.contains('[role="menuitem"]', "Tìm địa điểm khác").click();
});

Cypress.Commands.add("addDestination", (typed, name) => {
  cy.openPlaceDialog();
  cy.get('[role="dialog"] input').type(typed);
  cy.get('[role="dialog"]').contains("button", name).click();
  cy.get('[role="dialog"]').contains("button", "Xác nhận").click();
  cy.get('[role="dialog"]').should("not.exist");
});

// Results page with budget + one destination, then Phân tích
Cypress.Commands.add("analyzedSearch", (budget = "4000000") => {
  cy.openResults();
  cy.intercept("PUT", "**/destinations").as("putDestinations");
  cy.addDestination("Bách Khoa", BACH_KHOA);
  cy.wait("@putDestinations");
  cy.get(CARDS).first().should("contain", `phút xe máy đến ${BACH_KHOA}`);
  cy.budgetBox().type(budget);
  cy.intercept("POST", "**/api/v1/searches", (req) => {
    if (req.body.analyze) req.alias = "analyze";
  });
  cy.contains("aside button", "Phân tích").click();
  cy.wait("@analyze").its("response.statusCode").should("eq", 201);
  cy.contains("h2", "Kết quả phân tích").should("be.visible");
});
