import { CARDS, BACH_KHOA } from "../support/helpers";

const RENTED_ROOM = "65f0c0de000000000000000d"; // rented room in the memory seed
const UNKNOWN_ROOM = "000000000000000000000000";

describe("Feature 3 - View room details (UC2.7)", () => {
  it("VD11 - shows the details screen without and with a destination", () => {
    cy.openResults();
    cy.get(CARDS).first().contains("a", "Xem chi tiết").click();
    cy.location("pathname").should("match", /^\/phong\/[0-9a-f]{24}$/);
    cy.get("h1").should("be.visible");
    cy.contains("/tháng").should("be.visible");
    cy.contains("m²").should("exist");
    cy.contains("h2", "Tiện nghi").should("exist");
    cy.contains("h2", "Vị trí").should("exist");
    cy.contains("Chưa đặt điểm đến").should("exist");

    cy.addDestination("Bách Khoa", BACH_KHOA);
    cy.get(`section[aria-label="Di chuyển đến ${BACH_KHOA}"]`)
      .should("contain", "Xe máy")
      .and("contain", "Metro")
      .and("contain", "Xe buýt")
      .and("contain", "Đi bộ");
  });

  it("VD12 - tells the user a room is rented and returns to the same search", () => {
    cy.openResults();
    cy.location("search").should("include", "searchId=");
    cy.location("search").then((search) => {
      const searchId = new URLSearchParams(search).get("searchId");
      cy.intercept("GET", `**/api/v1/rooms/${RENTED_ROOM}*`).as("room");
      cy.visit(`/phong/${RENTED_ROOM}?searchId=${searchId}`);
      cy.wait("@room").then(({ response }) => {
        expect(response.statusCode).to.eq(410);
        expect(response.body.error.code).to.eq("ROOM_RENTED");
      });
      cy.contains("Phòng này đã được thuê.").should("be.visible");
      cy.contains("button", "Quay lại tìm phòng").click();
      cy.location("pathname").should("eq", "/tim-phong");
      cy.location("search").should("include", `searchId=${searchId}`);
    });
  });

  it("VD07 - shows not found for a room id that does not exist", () => {
    cy.intercept("GET", `**/api/v1/rooms/${UNKNOWN_ROOM}*`).as("room");
    cy.visit(`/phong/${UNKNOWN_ROOM}`);
    cy.wait("@room").its("response.statusCode").should("eq", 404);
    cy.contains("Không tìm thấy phòng này. Có thể tin đăng đã được gỡ.").should("be.visible");
    cy.contains("button", "Quay lại tìm phòng").should("be.visible");
  });
});
