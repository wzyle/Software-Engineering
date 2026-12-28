import { CARDS, BACH_KHOA, priceOf } from "../support/helpers";
const queries = require("../fixtures/queries.json");

describe("Feature 1 - Search rooms (UC2.5)", () => {
  it("SR14 - shows a message when no room matches", () => {
    cy.intercept("POST", "**/api/v1/searches").as("search");
    cy.searchFromHome("phòng dưới 500 nghìn");
    cy.contains(/^0 phòng phù hợp$/).should("be.visible");
    cy.contains("Không tìm thấy phòng phù hợp. Thử đổi khu vực, tăng ngân sách").should(
      "be.visible",
    );
    cy.get(CARDS).should("not.exist");
  });

  // Data-driven: one test per row in cypress/fixtures/queries.json
  queries.forEach((row) => {
    it(`SR33 - the query fills price and destination: "${row.query}"`, () => {
      cy.searchFromHome(row.query);
      cy.get(`select[aria-label="Mức ưu tiên của ${row.destination}"]`).should("exist");
      cy.budgetBox().should("have.value", row.budgetBox);
      cy.get(CARDS)
        .should("have.length.greaterThan", 0)
        .each(($card) => {
          expect(priceOf($card[0])).to.be.within(row.min, row.max);
        });
    });
  });

  it("SR34 - the budget box follows the new query", () => {
    cy.searchFromHome("phòng dưới 5 triệu");
    cy.budgetBox().should("have.value", "5.000.000");
    cy.searchFromHome("phòng dưới 4 triệu");
    cy.budgetBox().should("have.value", "4.000.000");
    cy.get(CARDS).first().should("be.visible");
    cy.budgetBox().should("be.enabled").type("{selectall}3500000");
    cy.contains("aside button", "Máy lạnh").click();
    cy.budgetBox().should("have.value", "3.500.000");
    // Phân tích needs a destination (noted as a correction in the PA4 result of SR34)
    cy.intercept("PUT", "**/destinations").as("putDestinations");
    cy.addDestination("Bách Khoa", BACH_KHOA);
    cy.wait("@putDestinations");
    cy.intercept("POST", "**/api/v1/searches", (req) => {
      if (req.body.analyze) req.alias = "analyze";
    });
    cy.contains("aside button", "Phân tích").should("be.enabled").click();
    cy.wait("@analyze").its("request.body.budget").should("eq", 3500000);
    cy.contains("aside", "Đến 3,5 triệu").should("exist");
  });
});
