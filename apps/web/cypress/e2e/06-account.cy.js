import { CARDS } from "../support/helpers";

function credentials(email, password) {
  cy.get('dialog input[name="email"]').clear().type(email);
  cy.get('dialog input[name="password"]').clear().type(password, { log: false });
  cy.get('dialog button[type="submit"]').click();
}

function register(role) {
  const email = `hm47-${role}-${Date.now()}@example.com`;
  cy.intercept("POST", "**/api/v1/auth/register").as("register");
  cy.visit("/");
  cy.contains("header button", "Đăng ký").click();
  cy.get('dialog input[name="fullName"]').type("Trần Minh Ánh");
  cy.get(`dialog input[value="${role}"]`).check();
  cy.get('dialog input[name="passwordConfirmation"]').type("Password1", { log: false });
  credentials(email, "Password1");
  cy.wait("@register").then(({ response }) => {
    expect(response.statusCode).to.eq(201);
    expect(response.body.user.role).to.eq(role);
  });
  cy.contains("header button", "Tài khoản").should("be.visible");
  return email;
}

function accountMenu() {
  cy.contains("header button", "Tài khoản").click();
  cy.get('[role="menu"][aria-label="Tài khoản"]')
    .should("contain", "Trần Minh Ánh")
    .find('[role="menuitem"]')
    .should("have.length", 3);
}

describe("HM-47 - Accounts (UC2.1-2.4)", () => {
  it("UC2.1-2.3 - logs out, then signs in to save a room on the original search", () => {
    const email = register("ROOM_SEEKER");
    cy.contains("header a", "Phòng đã lưu").click();
    cy.contains("Bạn chưa lưu phòng nào.").should("be.visible");
    cy.intercept("POST", "**/api/v1/auth/logout").as("logout");
    accountMenu();
    cy.contains('[role="menuitem"]', "Đăng xuất").click();
    cy.wait("@logout").its("response.statusCode").should("eq", 204);
    cy.location("pathname").should("eq", "/");
    cy.contains("header button", "Đăng nhập").should("be.visible");

    cy.intercept("GET", "**/api/v1/rooms/*/nearby", { radiusMeters: 1000, items: [] });
    cy.openResults();
    cy.get(CARDS).first().contains("a", "Xem chi tiết").click();
    cy.location("pathname").should("match", /^\/phong\/[0-9a-f]{24}$/);
    cy.location("search").should("include", "searchId=");
    cy.url().then((url) => {
      cy.intercept("PUT", "**/api/v1/me/saved-rooms/*").as("save");
      cy.contains("aside button", "Lưu").click();
      cy.contains("dialog", "Đăng nhập để lưu phòng").should("be.visible");
      credentials(email, "Password1");
      cy.wait("@save").its("response.statusCode").should("eq", 204);
      cy.url().should("eq", url);
      cy.contains("aside button", "Bỏ lưu").should("be.visible");
    });
    cy.contains("header a", "Phòng đã lưu").click();
    cy.intercept("DELETE", "**/api/v1/me/saved-rooms/*").as("remove");
    cy.get('button[aria-label^="Bỏ lưu "]').click();
    cy.wait("@remove").its("response.statusCode").should("eq", 204);
    cy.contains("Bạn chưa lưu phòng nào.").should("be.visible");
  });

  it("UC2.1 - rejects a mismatched confirmation and offers login for an existing email", () => {
    const email = register("ROOM_SEEKER");
    cy.reload();
    cy.contains("header button", "Đăng ký").click();
    cy.get('dialog input[name="fullName"]').type("Minh");
    cy.get('dialog input[name="passwordConfirmation"]').type("Password2", { log: false });
    credentials(email, "Password1");
    cy.contains('[role="alert"]', "Mật khẩu xác nhận không khớp").should("be.visible");
    cy.get('dialog input[name="passwordConfirmation"]').clear().type("Password1", { log: false });
    cy.get('dialog button[type="submit"]').click();
    cy.wait("@register").its("response.statusCode").should("eq", 409);
    cy.contains('[role="alert"]', "Email này đã được đăng ký").should("be.visible");
    cy.contains("dialog button", "Đăng nhập").click();
    cy.contains("dialog h2", "Đăng nhập").should("be.visible");
    cy.get('dialog button[aria-label="Đóng"]').click();
    cy.get("dialog").should("not.exist");
  });

  it("UC2.3 - navigates the account menu by keyboard and signs out on mobile", () => {
    register("LISTING_PROVIDER");
    cy.contains("header button", "Tài khoản").focus().type("{downarrow}");
    cy.focused().should("contain", "Tin đăng của tôi").type("{uparrow}");
    cy.focused().should("contain", "Đăng xuất").type("{home}");
    cy.focused().should("contain", "Tin đăng của tôi").type("{end}");
    cy.focused().should("contain", "Đăng xuất").type("{esc}");
    cy.focused().should("contain", "Tài khoản");
    cy.get('[role="menu"]').should("not.exist");
    cy.viewport(390, 780);
    cy.get('button[aria-label="Mở menu"]').click();
    cy.get('[role="dialog"][aria-label="Menu"]').within(() => {
      cy.contains("Trần Minh Ánh").should("be.visible");
      cy.contains("a", "Tin đăng của tôi").should("be.visible");
      cy.contains("a", "Đổi mật khẩu").should("be.visible");
      cy.contains("button", "Đăng xuất").click();
    });
    cy.contains("Đã đăng xuất").should("be.visible");
    cy.get('button[aria-label="Mở menu"]').click();
    cy.contains("button", "Đăng nhập").should("be.visible");
  });

  it("UC2.4 - validates new passwords and allows a retry after an incorrect current password", () => {
    register("ROOM_SEEKER");
    accountMenu();
    cy.contains('[role="menuitem"]', "Đổi mật khẩu").click();
    cy.contains("button", "Lưu thay đổi").click();
    cy.contains("Nhập mật khẩu hiện tại.").should("be.visible");
    cy.contains("Mật khẩu cần ít nhất 8 ký tự, có cả chữ và số.").should("be.visible");
    cy.get('input[name="currentPassword"]').type("Wrong123", { log: false });
    cy.get('input[name="newPassword"]').type("Wrong123", { log: false });
    cy.get('input[name="passwordConfirmation"]').type("Password2", { log: false });
    cy.contains("button", "Lưu thay đổi").click();
    cy.contains("Mật khẩu mới cần khác mật khẩu hiện tại.").should("be.visible");
    cy.contains("Mật khẩu không khớp.").should("be.visible");
    cy.get('input[name="newPassword"]').clear().type("Password2", { log: false });
    cy.contains("button", "Lưu thay đổi").click();
    cy.contains("Mật khẩu hiện tại không đúng.").should("be.visible");
    cy.get('button[aria-label="Hiện mật khẩu hiện tại"]').click();
    cy.get('input[name="currentPassword"]').should("have.attr", "type", "text");
    cy.contains("button", "Hủy").click();
    cy.get('input[name="currentPassword"]')
      .should("have.value", "")
      .and("have.attr", "type", "password");
    cy.contains("header button", "Tài khoản").should("be.visible");
  });

  it("UC2.4 - changes a provider password and accepts only the new one", () => {
    const email = register("LISTING_PROVIDER");
    accountMenu();
    cy.contains('[role="menuitem"]', "Đổi mật khẩu").click();
    cy.location("pathname").should("eq", "/doi-mat-khau");
    cy.get('input[name="currentPassword"]').type("Password1", { log: false });
    cy.get('input[name="newPassword"]').type("Password2", { log: false });
    cy.get('input[name="passwordConfirmation"]').type("Password2", { log: false });
    cy.intercept("PATCH", "**/api/v1/auth/password").as("password");
    cy.contains("button", "Lưu thay đổi").click();
    cy.wait("@password").its("response.statusCode").should("eq", 204);
    cy.contains("dialog", "Vui lòng đăng nhập lại").should("be.visible");
    credentials(email, "Password1");
    cy.contains('dialog [role="alert"]', "Email hoặc mật khẩu không đúng").should("be.visible");
    credentials(email, "Password2");
    accountMenu();
    cy.contains('[role="menuitem"]', "Tin đăng của tôi").click();
    cy.contains("h1", "Tin đăng của tôi").should("be.visible");
  });
});
