import { CARDS, priceOf, motoOf } from "../support/helpers";

const COLUMNS = "main article";

const pick = (count) => {
  for (let i = 0; i < count; i += 1) {
    cy.get(CARDS).eq(i).find('input[type="checkbox"]').check();
  }
};

const openComparison = () => {
  cy.intercept("POST", "**/api/v1/rooms/compare").as("compare");
  cy.contains("button", "Xem so sánh").click();
  cy.wait("@compare").its("response.statusCode").should("eq", 200);
};

describe("Feature 4 - Compare rooms (UC2.8)", () => {
  beforeEach(() => cy.analyzedSearch());

  it("CR01 - compares two available rooms", () => {
    pick(2);
    openComparison();
    cy.get(COLUMNS).should("have.length", 2);
    cy.contains("h2", "Kết quả so sánh").should("be.visible");
    ["Phù hợp nhất", "Giá thấp nhất", "Di chuyển nhanh nhất"].forEach((label) => {
      cy.contains("li", label).should("be.visible");
    });
    cy.contains("Phòng không so sánh được").should("not.exist");
  });

  it("CR14 - marks the cheapest room and the nearest room correctly", () => {
    cy.get(CARDS).then(($cards) => {
      const rooms = [...$cards].slice(0, 3).map((el) => ({ price: priceOf(el), moto: motoOf(el) }));
      const minPrice = Math.min(...rooms.map((room) => room.price));
      const minMoto = Math.min(...rooms.map((room) => room.moto));
      pick(3);
      openComparison();
      cy.get(COLUMNS).should("have.length", 3);
      cy.contains(COLUMNS, "Rẻ nhất").then(($column) => {
        expect(priceOf($column[0])).to.eq(minPrice);
      });
      // Columns keep the order in which the rooms were picked
      cy.get(COLUMNS).then(($columns) => {
        const index = [...$columns].findIndex((el) => el.innerText.includes("Gần nhất"));
        expect(index, "a column is tagged nearest").to.be.gte(0);
        expect(rooms[index].moto).to.eq(minMoto);
      });
    });
  });

  it("CR18 - does not allow a fifth room", () => {
    pick(4);
    openComparison();
    cy.get(COLUMNS)
      .should("have.length", 4)
      .each(($column) => {
        cy.wrap($column).should("contain", "/tháng").and("contain", "m²").and("contain", "phút");
        cy.wrap($column).find('[aria-label^="Điểm phù hợp"]').should("exist");
      });
    cy.contains("a", "Quay lại tìm kiếm").click();
    cy.get(CARDS).eq(4).find('input[type="checkbox"]').click();
    cy.contains('[role="dialog"]', "Chỉ so sánh tối đa 4 phòng").should("be.visible");
    cy.contains("button", "Đã hiểu").click();
    cy.get(CARDS).eq(4).find('input[type="checkbox"]').should("not.be.checked");
    cy.contains("4/4 phòng").should("be.visible");
  });

  it("HM-61 - the add-room dialog scrolls on a short screen", () => {
    pick(2);
    openComparison();
    cy.viewport(1000, 360);
    cy.contains("button", "Thêm phòng").click();
    cy.get('[role="dialog"] input[type="checkbox"]').last().scrollIntoView().should("be.visible");
    cy.get('[role="dialog"]').contains("button", "Xong").should("be.visible").click();
    cy.get('[role="dialog"]').should("not.exist");
  });
});
