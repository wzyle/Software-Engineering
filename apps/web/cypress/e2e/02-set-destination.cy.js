import { CARDS, BACH_KHOA } from "../support/helpers";

describe("Feature 2 - Set destination (UC2.6)", () => {
  beforeEach(() => {
    cy.openResults();
    cy.intercept("PUT", "**/api/v1/searches/*/destinations").as("putDestinations");
  });

  it("SD13 - picks a suggested destination", () => {
    cy.addDestination("Bách Khoa", BACH_KHOA);
    cy.wait("@putDestinations").its("response.statusCode").should("eq", 200);
    cy.get(CARDS).each(($card) => {
      cy.wrap($card).should("contain", `phút xe máy đến ${BACH_KHOA}`);
    });
  });

  it("SD16 - suggests a metro station when typed without accents", () => {
    cy.openPlaceDialog();
    cy.get('[role="dialog"] input').type("phuoc long");
    cy.get('[role="dialog"]').contains("button", "Ga Phước Long").click();
    cy.get('[role="dialog"]').contains("button", "Xác nhận").click();
    cy.wait("@putDestinations").its("response.statusCode").should("eq", 200);
    cy.get(CARDS).first().should("contain", "phút xe máy đến Ga Phước Long");
  });

  it("SD23 - accepts three destinations and refuses a fourth", () => {
    const places = [
      ["Bách Khoa", BACH_KHOA],
      ["Công nghệ Thông tin", "Đại học Công nghệ Thông tin"],
      ["Tao Đàn", "Công viên Tao Đàn"],
    ];
    places.forEach(([typed, name], index) => {
      cy.addDestination(typed, name);
      cy.wait("@putDestinations").its("response.statusCode").should("eq", 200);
      cy.contains(`${index + 1}/3 điểm đến`).should("be.visible");
      places.slice(0, index + 1).forEach(([, added]) => {
        cy.get(CARDS).first().should("contain", `phút xe máy đến ${added}`);
      });
    });
    cy.contains("button", "Thêm điểm đến").click();
    cy.contains("Tối đa 3 điểm đến").should("be.visible");
    cy.get('[role="menu"]').should("not.exist");
    cy.contains("3/3 điểm đến").should("be.visible");
    cy.get("@putDestinations.all").should("have.length", 3);
  });
});
