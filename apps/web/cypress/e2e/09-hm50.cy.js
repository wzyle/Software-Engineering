// UC2.9, UC2.10 and UC2.15. Case IDs match the PA5 test case sheet.
import { CARDS } from "../support/helpers";

const PASSWORD = "Password1";
const control = (name) => cy.get(`[data-test="${name}"]`);
const saveButton = () => cy.get('aside [data-test="save-room"]');
const api = (user, method, url, body) =>
  cy.request({ method, url: `/api/v1${url}`, body, auth: { bearer: user.accessToken } });

function newSeeker() {
  const email = `hm50-${Date.now()}-${Cypress._.random(1e6)}@example.com`;
  return cy
    .request("POST", "/api/v1/auth/register", {
      email,
      fullName: "Test HM50",
      role: "ROOM_SEEKER",
      password: PASSWORD,
      passwordConfirmation: PASSWORD,
    })
    .then(({ body }) => ({ email, accessToken: body.accessToken }));
}

function rooms() {
  return cy
    .request("POST", "/api/v1/searches", { budget: 10000000 })
    .then(({ body }) => body.results.map((result) => result.room));
}

function fillLogin(user) {
  cy.intercept("POST", "**/api/v1/auth/login").as("login");
  control("auth-form").find('[name="email"]').type(user.email);
  control("auth-form").find('[name="password"]').type(PASSWORD, { log: false });
  control("auth-submit").click();
  cy.wait("@login").its("response.statusCode").should("eq", 200);
}

// Saving works only after the saved list has arrived, so wait for it.
function logIn(user) {
  cy.intercept("GET", "**/api/v1/me/saved-rooms").as("loaded");
  control("open-login").click();
  fillLogin(user);
  control("account-menu").should("be.visible");
  cy.wait("@loaded");
}

function openSaved() {
  cy.intercept("GET", "**/api/v1/me/saved-rooms").as("list");
  cy.get('header a[href="/phong-da-luu"]').click();
  cy.wait("@list");
}

const openRoom = (room) => {
  cy.intercept("GET", "**/api/v1/rooms/*/nearby", { radiusMeters: 1000, items: [] });
  cy.visit(`/phong/${room.id}`);
  cy.contains("h1", room.title).should("be.visible");
};

beforeEach(() => {
  cy.intercept("PUT", "**/api/v1/me/saved-rooms/*").as("save");
  cy.intercept("DELETE", "**/api/v1/me/saved-rooms/*").as("remove");
});

describe("UC2.9 - Save room", () => {
  // Saving works once the list has arrived; the empty saved page proves that it has.
  function signedInResults(user) {
    cy.visit("/");
    logIn(user);
    openSaved();
    cy.contains("Bạn chưa lưu phòng nào.").should("be.visible");
    cy.get('header a[href="/tim-phong"]').first().click();
    cy.get(CARDS).should("have.length.greaterThan", 4);
  }

  it("UC2.9-01 saves from the search results", () => {
    newSeeker().then((user) => {
      signedInResults(user);
      cy.get(CARDS).first().find('[data-test="save-toggle"]').click();
      cy.wait("@save").its("response.statusCode").should("eq", 204);
      // Scoped: searching all 112 cards for the text starves the page until the 4 s toast is missed.
      cy.contains('[role="status"]', "Đã lưu phòng").should("be.visible");
      cy.get(CARDS)
        .first()
        .find('[data-test="save-toggle"]')
        .should("have.attr", "aria-pressed", "true");
      openSaved();
      control("saved-room").should("have.length", 1);
    });
  });

  it("UC2.9-02 keeps a room saved from its details after reload", () => {
    newSeeker().then((user) => {
      signedInResults(user);
      cy.intercept("GET", "**/api/v1/rooms/*/nearby", { radiusMeters: 1000, items: [] });
      cy.get(CARDS).first().contains("a", "Xem chi tiết").click();
      saveButton().click();
      cy.wait("@save").its("response.statusCode").should("eq", 204);
      saveButton().should("contain", "Đã lưu");
      cy.reload();
      control("account-menu").should("be.visible");
      saveButton().should("contain", "Đã lưu");
      openSaved();
      control("saved-room").should("have.length", 1);
    });
  });

  it("UC2.9-03 completes the pending save after login", () => {
    newSeeker().then((user) => {
      rooms().then(([room]) => {
        openRoom(room);
        saveButton().click();
        cy.contains("dialog h2", "để lưu phòng").should("be.visible");
        fillLogin(user);
        cy.wait("@save").its("response.statusCode").should("eq", 204);
        cy.location("pathname").should("eq", `/phong/${room.id}`);
        saveButton().should("contain", "Đã lưu");
        openSaved();
        control("saved-room").should("have.length", 1);
      });
    });
  });

  it("UC2.9-04 removes a saved room from its details", () => {
    newSeeker().then((user) => {
      rooms().then(([room]) => {
        api(user, "PUT", `/me/saved-rooms/${room.id}`);
        openRoom(room);
        logIn(user);
        saveButton().should("contain", "Đã lưu").click();
        cy.wait("@remove").its("response.statusCode").should("eq", 204);
        cy.contains("Đã bỏ lưu phòng").should("be.visible");
        saveButton().should("have.attr", "aria-pressed", "false");
        openSaved();
        cy.contains("Bạn chưa lưu phòng nào.").should("be.visible");
      });
    });
  });

  it("UC2.9-05 keeps one entry after two save requests", () => {
    newSeeker().then((user) => {
      rooms().then(([room]) => {
        api(user, "PUT", `/me/saved-rooms/${room.id}`).its("status").should("eq", 204);
        api(user, "PUT", `/me/saved-rooms/${room.id}`).its("status").should("eq", 204);
        cy.visit("/");
        logIn(user);
        openSaved();
        control("saved-room").should("have.length", 1);
      });
    });
  });
});

describe("UC2.10 - View saved rooms", () => {
  it("UC2.10-01 shows an empty shortlist", () => {
    newSeeker().then((user) => {
      cy.visit("/");
      logIn(user);
      openSaved();
      cy.contains("Bạn chưa lưu phòng nào.").should("be.visible");
      control("saved-room").should("not.exist");
    });
  });

  it("UC2.10-02 restores the signed-in shortlist after reload and opens a room", () => {
    newSeeker().then((user) => {
      rooms().then(([first, second]) => {
        api(user, "PUT", `/me/saved-rooms/${first.id}`);
        api(user, "PUT", `/me/saved-rooms/${second.id}`);
        cy.visit("/");
        logIn(user);
        openSaved();
        control("saved-room").should("have.length", 2);
        cy.reload();
        control("account-menu").should("be.visible");
        control("saved-room").should("have.length", 2);
        cy.contains('[data-test="saved-room"] a', first.title).click();
        cy.location("pathname").should("eq", `/phong/${first.id}`);
      });
    });
  });

  it("UC2.10-03 shows only the current seeker's rooms", () => {
    rooms().then(([first, second]) => {
      newSeeker().then((a) => {
        newSeeker().then((b) => {
          api(a, "PUT", `/me/saved-rooms/${first.id}`);
          api(b, "PUT", `/me/saved-rooms/${second.id}`);
          cy.visit("/");
          logIn(a);
          openSaved();
          control("saved-room").should("have.length", 1).and("contain", first.title);
          cy.reload();
          control("saved-room").should("have.length", 1).and("contain", first.title);
          control("account-menu").click();
          control("logout").click();
          control("open-login").should("be.visible");
          logIn(b);
          openSaved();
          cy.reload();
          control("saved-room").should("have.length", 1).and("contain", second.title);
        });
      });
    });
  });

  it("UC2.10-04 flags a room that is no longer available and lets it be removed", () => {
    newSeeker().then((user) => {
      rooms().then(([room]) => {
        api(user, "PUT", `/me/saved-rooms/${room.id}`);
        // The memory API cannot turn a room into RENTED, so only that field is replaced.
        cy.intercept("GET", "**/api/v1/me/saved-rooms", (req) => {
          // A cached 304 has no body to change.
          delete req.headers["if-none-match"];
          req.continue((res) => {
            res.body.items.forEach((item) => (item.status = "RENTED"));
          });
        });
        cy.visit("/");
        logIn(user);
        cy.get('header a[href="/phong-da-luu"]').click();
        control("saved-room").should("have.length", 1).and("contain", "Đã được thuê");
        control("remove-saved").click();
        cy.wait("@remove").its("response.statusCode").should("eq", 204);
        control("saved-room").should("not.exist");
      });
    });
  });

  it("UC2.10-05 removes a room from the shortlist page", () => {
    newSeeker().then((user) => {
      rooms().then(([first, second]) => {
        api(user, "PUT", `/me/saved-rooms/${first.id}`);
        api(user, "PUT", `/me/saved-rooms/${second.id}`);
        cy.visit("/");
        logIn(user);
        openSaved();
        cy.get(`[aria-label="Bỏ lưu ${first.title}"]`).click();
        cy.wait("@remove").its("response.statusCode").should("eq", 204);
        control("saved-room").should("have.length", 1).and("contain", second.title);
        api(user, "GET", "/me/saved-rooms")
          .its("body.items")
          .should((items) => expect(items.map((item) => item.roomId)).to.deep.eq([second.id]));
      });
    });
  });

  it("UC2.10-06 compares rooms from the shortlist", () => {
    newSeeker().then((user) => {
      rooms().then(([first, second]) => {
        api(user, "PUT", `/me/saved-rooms/${first.id}`);
        api(user, "PUT", `/me/saved-rooms/${second.id}`);
        cy.visit("/");
        logIn(user);
        openSaved();
        control("compare-saved").should("be.disabled");
        control("saved-room").eq(0).find('input[type="checkbox"]').check();
        control("compare-saved").should("be.disabled");
        control("saved-room").eq(1).find('input[type="checkbox"]').check();
        control("compare-saved").should("be.enabled").click();
        cy.location("pathname").should("eq", "/so-sanh");
        cy.contains(first.title).should("be.visible");
        cy.contains(second.title).should("be.visible");
      });
    });
  });
});

describe("UC2.15 - Report listing", () => {
  const choose = (reason) => control("report-form").contains("label", reason).click();
  const report = (user, room) =>
    api(user, "POST", `/rooms/${room.id}/reports`, { reason: "Lừa đảo" })
      .its("status")
      .should("eq", 201);

  beforeEach(() => {
    cy.intercept("POST", "**/api/v1/rooms/*/reports").as("report");
  });

  function openReportForm(user, room) {
    openRoom(room);
    logIn(user);
    control("report-open").click();
    control("report-form").should("be.visible");
  }

  it("UC2.15-01 accepts a valid report without exposing the trust score", () => {
    newSeeker().then((user) => {
      rooms().then(([room]) => {
        openReportForm(user, room);
        control("report-submit").click();
        cy.contains("Chọn một lý do.").should("be.visible");
        choose("Thông tin sai");
        control("report-submit").click();
        cy.wait("@report").then(({ response }) => {
          expect(response.statusCode).to.eq(201);
          expect(Object.keys(response.body)).to.deep.eq(["reportId"]);
        });
        cy.contains("Đã gửi báo cáo").should("be.visible");
        control("report-form").should("not.exist");
      });
    });
  });

  it("UC2.15-02 opens the report form after a guest signs in", () => {
    newSeeker().then((user) => {
      rooms().then(([room]) => {
        openRoom(room);
        control("report-open").click();
        cy.contains('[role="dialog"]', "Đăng nhập để báo cáo")
          .contains("button", "Đăng nhập")
          .click();
        fillLogin(user);
        control("report-form").should("be.visible");
        cy.location("pathname").should("eq", `/phong/${room.id}`);
        cy.get("@report.all").should("have.length", 0);
      });
    });
  });

  it("UC2.15-03 rejects a duplicate report", () => {
    newSeeker().then((user) => {
      rooms().then(([room]) => {
        report(user, room);
        openReportForm(user, room);
        choose("Lừa đảo");
        control("report-submit").click();
        cy.wait("@report").its("response.statusCode").should("eq", 409);
        control("report-form").should("contain", "Bạn đã báo cáo tin này rồi.");
      });
    });
  });

  it("UC2.15-04 enforces the limit of 5 reports per 24 hours", () => {
    newSeeker().then((user) => {
      rooms().then((list) => {
        list.slice(0, 5).forEach((room) => report(user, room));
        openReportForm(user, list[5]);
        choose("Khác");
        control("report-submit").click();
        cy.wait("@report").its("response.statusCode").should("eq", 429);
        control("report-form").should("contain", "Bạn đã đạt giới hạn báo cáo.");
      });
    });
  });

  it("UC2.15-05 sends nothing when the report is cancelled", () => {
    newSeeker().then((user) => {
      rooms().then(([room]) => {
        openReportForm(user, room);
        choose("Lừa đảo");
        control("report-cancel").click();
        control("report-form").should("not.exist");
        cy.contains("h1", room.title).should("be.visible");
        cy.get("@report.all").should("have.length", 0);
      });
    });
  });
});
