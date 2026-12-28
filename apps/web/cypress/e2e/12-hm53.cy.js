// HM-53: cases of UC2.6, UC2.12 and UC2.14 that 02-set-destination and 10-listings leave open,
// and the steps of the room details (UC2.7) and comparison (UC2.8) pages that no other spec covers.
// Everything runs against the real API with in-memory data. Map searches are stubbed, because
// the public geocoder must not be called by tests.
import { CARDS, BACH_KHOA } from "../support/helpers";

const PASSWORD = "Password1";
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const control = (name) => cy.get(`[data-test="${name}"]`);
const field = (name) => control(`listing-${name}`);
const item = (title) => cy.contains('[data-test="listing-item"]', title);
const unique = (label) => `${label} ${Date.now()}-${Cypress._.random(1e5)}`;
const inDialog = (name) => cy.get('[role="dialog"]').contains("button", name);
const removeDestination = (name) => cy.get(`[aria-label="Bỏ điểm đến ${name}"]`).click();

describe("UC2.6 - Set destination, change and refusal", () => {
  beforeEach(() => {
    cy.openResults();
    cy.intercept("PUT", "**/api/v1/searches/*/destinations").as("update");
  });

  it("UC2.6-04 clears the only destination and its travel times", () => {
    cy.addDestination("Bách Khoa", BACH_KHOA);
    cy.wait("@update").its("response.statusCode").should("eq", 200);
    cy.get(CARDS).first().should("contain", `phút xe máy đến ${BACH_KHOA}`);
    removeDestination(BACH_KHOA);
    cy.wait("@update").then(({ request, response }) => {
      expect(request.body.destinations).to.have.length(0);
      expect(response.statusCode).to.eq(200);
    });
    cy.contains("button", "Đặt nơi đi học/đi làm").should("be.visible");
    cy.get(CARDS).should("have.length.greaterThan", 4);
    cy.get(CARDS).first().should("not.contain", "phút xe máy đến");
  });

  it("UC2.6-05 refuses a place outside Ho Chi Minh City and keeps the current one", () => {
    cy.addDestination("Bách Khoa", BACH_KHOA);
    cy.wait("@update").its("response.statusCode").should("eq", 200);
    // The map lookup is stubbed. The refusal itself comes from the real API.
    cy.intercept("GET", "**/api/v1/places/suggest*", [
      { name: "Hồ Hoàn Kiếm", address: "Hoàn Kiếm, Hà Nội", lat: 21.0287, lng: 105.8524 },
    ]);
    cy.openPlaceDialog();
    cy.get('[role="dialog"] input').type("Hồ Hoàn Kiếm");
    inDialog("Hồ Hoàn Kiếm").click();
    inDialog("Xác nhận").click();
    cy.wait("@update").its("response.statusCode").should("eq", 422);
    cy.contains("Điểm đến phải ở TP.HCM").should("be.visible");
    cy.contains("1/3 điểm đến").should("be.visible");
    cy.get(CARDS).first().should("contain", `phút xe máy đến ${BACH_KHOA}`);
  });

  it("UC2.6-06 does not add the same destination twice", () => {
    cy.addDestination("Bách Khoa", BACH_KHOA);
    cy.wait("@update").its("response.statusCode").should("eq", 200);
    cy.get(CARDS).first().should("contain", `phút xe máy đến ${BACH_KHOA}`);
    cy.addDestination("Bách Khoa", BACH_KHOA);
    cy.contains("Địa điểm này đã có trong danh sách.").should("be.visible");
    cy.contains("1/3 điểm đến").should("be.visible");
    cy.get("@update.all").should("have.length", 1);
  });
});

describe("UC2.6 - Set destination after an analysis", () => {
  it("UC2.6-07 scores the rooms again for the new destination", () => {
    const place = "Công viên Tao Đàn";
    cy.analyzedSearch();
    cy.addDestination("Tao Đàn", place);
    cy.wait("@putDestinations").then(({ response }) => {
      expect(response.statusCode).to.eq(200);
      expect(response.body.analyzed).to.eq(true);
    });
    removeDestination(BACH_KHOA);
    cy.wait("@putDestinations").then(({ response }) => {
      expect(response.statusCode).to.eq(200);
      expect(response.body.destinations.map(({ name }) => name)).to.deep.eq([place]);
      response.body.results.forEach(({ evaluation }) =>
        expect(evaluation.total).to.be.within(0, 100),
      );
    });
    cy.get(CARDS).each(($card) => {
      cy.wrap($card).should("contain", `phút xe máy đến ${place}`);
      cy.wrap($card).should("not.contain", BACH_KHOA);
      cy.wrap($card).find('[aria-label^="Điểm phù hợp"]').should("exist");
    });
  });
});

describe("UC2.7 and UC2.8 - Remaining page steps", () => {
  it("UC2.7-05 reveals the phone on request, compares the room and retries a failed load", () => {
    cy.intercept("GET", "**/api/v1/rooms/*/nearby", { radiusMeters: 1000, items: [] });
    let fail = true;
    cy.intercept("GET", /\/api\/v1\/rooms\/[0-9a-f]{24}(\?.*)?$/, (req) => {
      if (fail) req.reply(500, {});
      else req.continue();
    });
    cy.openResults();
    cy.get(CARDS).first().contains("a", "Xem chi tiết").click();
    cy.contains("Chưa tải được chi tiết phòng.").should("be.visible");
    cy.then(() => (fail = false));
    cy.contains("button", "Tải lại").click();
    cy.contains("aside button", "Hiện số").click();
    cy.get("aside").should("not.contain", "Hiện số");
    cy.contains("aside button", "Thêm vào so sánh").click();
    cy.contains("aside button", "Đã thêm vào so sánh").click();
    cy.contains("aside button", "Thêm vào so sánh").should("be.visible");
  });

  it("UC2.8-09 updates the comparison after a destination is removed", () => {
    cy.analyzedSearch();
    cy.get(CARDS).eq(0).find('input[type="checkbox"]').check();
    cy.get(CARDS).eq(1).find('input[type="checkbox"]').check();
    let fail = true;
    cy.intercept("POST", "**/api/v1/rooms/compare", (req) => {
      if (fail) req.reply(500, {});
      else req.continue();
    });
    cy.contains("button", "Xem so sánh").click();
    cy.contains("Chưa tải được kết quả so sánh.").should("be.visible");
    cy.then(() => (fail = false));
    cy.contains("button", "Tải lại").click();
    cy.get("main article").should("have.length", 2);
    cy.get("main article").first().contains("button", "Xem bản đồ").click();
    control("map-dialog").should("contain", `Điểm đến: ${BACH_KHOA}`);
    control("map-close").click();
    removeDestination(BACH_KHOA);
    cy.wait("@putDestinations").its("response.statusCode").should("eq", 200);
    cy.contains("button", "Đặt nơi đi học/đi làm").should("be.visible");
    cy.get("main article").should("have.length", 2).and("contain", "Chưa đặt điểm đến");
  });
});

function newProvider() {
  const email = `hm53-${Date.now()}-${Cypress._.random(1e6)}@example.com`;
  return cy
    .request("POST", "/api/v1/auth/register", {
      email,
      fullName: "Test HM53",
      role: "LISTING_PROVIDER",
      password: PASSWORD,
      passwordConfirmation: PASSWORD,
    })
    .then(({ body }) => ({ email, accessToken: body.accessToken }));
}

const listing = (title, images) => ({
  title,
  address: "Đường Tô Hiến Thành",
  district: "Quận 10",
  price: 3800000,
  area: 22,
  roomType: "PHONG_TRO",
  images,
  host: { name: "Chị Lan", phone: "0909412128" },
  location: { lat: 10.776, lng: 106.667 },
  sourceUrl: "https://example.com/post",
});

// Uploads through the real endpoint; scripts/e2e-stubs.mjs stands in for the image store.
function uploadPhoto(user) {
  return cy.then(async () => {
    const form = new FormData();
    form.set("file", new Blob([PNG], { type: "image/png" }), "room.png");
    const response = await fetch("/api/v1/uploads", {
      method: "POST",
      headers: { Authorization: `Bearer ${user.accessToken}` },
      body: form,
    });
    expect(response.status).to.eq(201);
    return response.json();
  });
}

const create = (user, body, failOnStatusCode = true) =>
  cy.request({
    method: "POST",
    url: "/api/v1/listings",
    body,
    failOnStatusCode,
    auth: { bearer: user.accessToken },
  });

function logIn(user) {
  control("open-login").click();
  control("auth-form").find('[name="email"]').type(user.email);
  control("auth-form").find('[name="password"]').type(PASSWORD, { log: false });
  control("auth-submit").click();
  control("account-menu").should("be.visible");
}

function openMyListings() {
  control("account-menu").click();
  control("my-listings").click();
  cy.contains("h1", "Tin của tôi").should("be.visible");
}

describe("UC2.12 and UC2.14 - Remaining listing cases", () => {
  beforeEach(() => {
    cy.intercept("GET", "https://res.cloudinary.com/**", { body: "" });
  });

  it("UC2.12-08 shows the new price to seekers in the search results", () => {
    const title = unique("Phòng đổi giá");
    newProvider().then((user) => {
      uploadPhoto(user).then((photo) => create(user, listing(title, [photo])));
      cy.visit("/");
      logIn(user);
      openMyListings();
      item(title).find('[data-test="listing-edit"]').click();
      field("title").should("have.value", title);
      cy.intercept("PATCH", "**/api/v1/listings/*").as("patch");
      field("price").clear().type("4100000");
      field("submit").click();
      cy.wait("@patch").its("response.statusCode").should("eq", 200);
      cy.openResults();
      cy.contains(CARDS, title).should("contain", "4.100.000đ").and("not.contain", "3.800.000đ");
    });
  });

  it("UC2.12-09 recovers from a failed load of the edit form", () => {
    const title = unique("Phòng tải lỗi");
    newProvider().then((user) => {
      uploadPhoto(user).then((photo) => create(user, listing(title, [photo])));
      let fail = true;
      cy.intercept("GET", "**/api/v1/me/listings/*", (req) => {
        if (fail) req.reply(500, {});
        else req.continue();
      });
      cy.visit("/");
      logIn(user);
      openMyListings();
      const edit = () => item(title).find('[data-test="listing-edit"]').click();
      edit();
      cy.contains('[role="alert"]', "Chưa tải được tin.").should("be.visible");
      cy.contains("button", "Về Tin của tôi").click();
      edit();
      cy.contains('[role="alert"]', "Chưa tải được tin.").should("be.visible");
      cy.then(() => (fail = false));
      cy.contains("button", "Thử lại").click();
      field("title").should("have.value", title);
    });
  });

  it("UC2.14-09 refuses a rent of zero in the form and a negative rent in the API", () => {
    newProvider().then((user) => {
      cy.intercept("POST", "**/api/v1/listings").as("create");
      cy.visit("/");
      logIn(user);
      openMyListings();
      cy.contains("main a", "Đăng phòng mới").click();
      field("price").type("0");
      field("submit").click();
      cy.contains("Giá thuê phải lớn hơn 0.").should("be.visible");
      cy.get("@create.all").should("have.length", 0);
      uploadPhoto(user).then((photo) => {
        const body = { ...listing(unique("Phòng giá âm"), [photo]), price: -1 };
        create(user, body, false).its("status").should("eq", 400);
      });
    });
  });

  it("UC2.14-10 never shows one provider's draft to another", () => {
    const title = unique("Nháp của tài khoản một");
    newProvider().then((first) => {
      newProvider().then((second) => {
        const openForm = () => {
          openMyListings();
          cy.contains("main a", "Đăng phòng mới").click();
        };
        const logOut = () => {
          control("account-menu").click();
          control("logout").click();
          control("open-login").should("be.visible");
        };
        cy.visit("/");
        logIn(first);
        openForm();
        field("title").type(title);
        logOut();
        logIn(second);
        openForm();
        field("title").should("have.value", "");
        cy.contains("Đã mở lại bản nháp").should("not.exist");
        logOut();
        logIn(first);
        openForm();
        field("title").should("have.value", title);
      });
    });
  });
});
