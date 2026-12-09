import { CARDS, BACH_KHOA, priceOf } from "../support/helpers";

const BUDGET = 4000000;
const scoreOf = (el) =>
  Number(el.querySelector('[aria-label^="Điểm phù hợp"]').textContent.split("/")[0]);

describe("Feature 5 - Room analysis and near matches (UC2.5)", () => {
  it("SR06 - analysis scores every room and sorts by score", () => {
    cy.analyzedSearch(String(BUDGET));
    cy.get(CARDS).then(($cards) => {
      const scores = [...$cards].map(scoreOf);
      scores.forEach((score) => expect(score).to.be.within(0, 100));
      expect(scores).to.deep.eq([...scores].sort((a, b) => b - a));
    });
  });

  it("SR08 - suggests near matches that are over budget but closer", () => {
    cy.analyzedSearch(String(BUDGET));
    cy.contains("h2", "Gợi ý gần đúng tiêu chí").should("exist");
    cy.get(CARDS).each(($card) => {
      expect(priceOf($card[0])).to.be.lte(BUDGET);
    });
    cy.get("#near-group article")
      .should("have.length.greaterThan", 0)
      .each(($card) => {
        const over = priceOf($card[0]) - BUDGET;
        expect(over).to.be.greaterThan(0);
        expect($card[0].innerText).to.include(`Vượt ngân sách ${over.toLocaleString("vi-VN")}`);
        expect($card[0].innerText).to.match(/Gần hơn \d+ phút/);
      });
  });

  it("SR09 - shows no near match without analysis", () => {
    cy.openResults();
    cy.intercept("PUT", "**/destinations").as("putDestinations");
    cy.addDestination("Bách Khoa", BACH_KHOA);
    cy.wait("@putDestinations").its("response.body.nearMatches").should("have.length", 0);
    cy.budgetBox().type(String(BUDGET));
    cy.get("#near-group").should("not.exist");
    cy.get('[aria-label^="Điểm phù hợp"]').should("not.exist");
  });
});
