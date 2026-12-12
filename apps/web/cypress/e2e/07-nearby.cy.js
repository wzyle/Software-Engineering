import { CARDS } from "../support/helpers";

describe("HM-47 - Nearby places on room details", () => {
  it("keeps the room visible on failure and retries all three OpenStreetMap categories", () => {
    const items = [
      { category: "supermarket", name: "Siêu thị A", id: "way/1", distanceMeters: 70 },
      { category: "gym", name: "Gym B", id: "node/2", distanceMeters: 120 },
      { category: "food", name: "Quán C", id: "relation/3", distanceMeters: 200 },
    ];
    const nearby = "**/api/v1/rooms/*/nearby";
    cy.intercept("GET", nearby, {
      statusCode: 503,
      body: { error: { code: "NEARBY_UNAVAILABLE" } },
    });
    cy.openResults();
    cy.get(CARDS).first().contains("a", "Xem chi tiết").click();
    cy.contains("h2", "Tiện ích quanh phòng").should("exist");
    cy.contains("Chưa tải được tiện ích từ OpenStreetMap.").should("exist");
    cy.get("h1").should("be.visible");
    cy.url().then((url) => {
      cy.intercept("GET", nearby, { body: { radiusMeters: 1000, items } }).as("retry");
      cy.contains("button", "Thử lại").click();
      cy.wait("@retry").its("response.statusCode").should("eq", 200);
      cy.url().should("eq", url);
      cy.contains("Chưa tải được tiện ích từ OpenStreetMap.").should("not.exist");
      ["Siêu thị", "Phòng gym", "Ăn uống"].forEach((title, index) => {
        const item = items[index];
        cy.contains("h3", title)
          .closest("section")
          .within(() => {
            cy.contains("a", item.name).should(
              "have.attr",
              "href",
              "https://www.openstreetmap.org/" + item.id,
            );
            cy.contains(item.distanceMeters + " m").should("exist");
          });
      });
    });
  });
});
