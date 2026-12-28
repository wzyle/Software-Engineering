import { CARDS } from "../support/helpers";

function credentials(email, password) {
  cy.get('dialog input[name="email"]').clear().type(email);
  cy.get('dialog input[name="password"]').clear().type(password, { log: false });
  control("auth-submit").click();
}

function register(role) {
  const email = `hm47-${role}-${Date.now()}@example.com`;
  cy.intercept("POST", "**/api/v1/auth/register").as("register");
  cy.visit("/");
  control("open-register").click();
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
    cy.contains("header a", "Đã lưu").click();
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
      cy.contains("aside button", "Đã lưu").should("be.visible");
    });
    cy.contains("header a", "Đã lưu").click();
    cy.intercept("DELETE", "**/api/v1/me/saved-rooms/*").as("remove");
    cy.get('button[aria-label^="Bỏ lưu "]').click();
    cy.wait("@remove").its("response.statusCode").should("eq", 204);
    cy.contains("Bạn chưa lưu phòng nào.").should("be.visible");
  });

  it("UC2.1 - rejects a mismatched confirmation and offers login for an existing email", () => {
    const email = register("ROOM_SEEKER");
    cy.reload();
    accountMenu();
    control("logout").click();
    control("open-login").should("be.visible");
    control("open-register").click();
    cy.get('dialog input[name="fullName"]').type("Minh");
    cy.get('dialog input[name="passwordConfirmation"]').type("Password2", { log: false });
    credentials(email, "Password1");
    cy.contains('[role="alert"]', "Mật khẩu xác nhận không khớp").should("be.visible");
    cy.get('dialog input[name="passwordConfirmation"]').clear().type("Password1", { log: false });
    control("auth-submit").click();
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
    cy.contains("h1", "Tin của tôi").should("be.visible");
  });
});

const control = (name) => cy.get(`[data-test="${name}"]`);
const field = (name) => control("auth-form").find(`[name="${name}"]`);
const uniqueEmail = () => `viet-${Date.now()}@example.com`;
function seed(role = "ROOM_SEEKER") {
  const email = uniqueEmail();
  cy.request("POST", "/api/v1/auth/register", {
    email,
    fullName: "Test Viet",
    role,
    password: "Password1",
    passwordConfirmation: "Password1",
  })
    .its("status")
    .should("eq", 201);
  return email;
}

describe("UC2.1 - Register", () => {
  for (const role of ["ROOM_SEEKER", "LISTING_PROVIDER"]) {
    it("creates a session for " + role, () => {
      register(role);
      control("account-menu").click();
      cy.contains("Trần Minh Ánh").should("be.visible");
    });
  }
  for (const [name, value, reason] of [
    ["email", "bad-email", "typeMismatch"],
    ["fullName", "", "valueMissing"],
  ]) {
    it("blocks " + reason + " on " + name, () => {
      cy.visit("/");
      control("open-register").click();
      if (value) field(name).type(value);
      control("auth-submit").click();
      field(name).then(($input) => expect($input[0].validity[reason]).to.eq(true));
      control("account-menu").should("not.exist");
    });
  }
  it("blocks seven characters and accepts eight on the same form", () => {
    const email = uniqueEmail();
    cy.intercept("POST", "**/auth/register").as("create");
    cy.visit("/");
    control("open-register").click();
    field("fullName").type("Test Viet");
    field("passwordConfirmation").type("Short12");
    credentials(email, "Short12");
    field("password").should("have.attr", "minlength", "8");
    control("auth-form").should("exist");
    control("account-menu").should("not.exist");
    field("passwordConfirmation").type("3");
    field("password").type("3");
    control("auth-submit").click();
    cy.wait("@create").its("response.statusCode").should("eq", 201);
    control("account-menu").should("be.visible");
  });
  it("rejects whitespace in place of a name", () => {
    cy.visit("/");
    control("open-register").click();
    field("fullName").type("   ");
    field("passwordConfirmation").type("Password1");
    credentials(uniqueEmail(), "Password1");
    control("auth-form").should("contain", "Vui lòng nhập họ và tên");
  });
});

describe("UC2.2 - Login", () => {
  for (const role of ["ROOM_SEEKER", "LISTING_PROVIDER"]) {
    it("restores the exact URL for " + role, () => {
      const email = seed(role);
      cy.visit("/tim-phong?q=Homie");
      cy.intercept("POST", "**/auth/login").as("login");
      control("open-login").click();
      cy.url().then((url) => {
        credentials(email, "Password1");
        cy.wait("@login").its("response.body.user.role").should("eq", role);
        control("account-menu").should("be.visible");
        cy.url().should("eq", url);
      });
    });
  }
  for (const known of [true, false]) {
    it(known ? "rejects the wrong password" : "rejects an unknown email", () => {
      const email = known ? seed() : uniqueEmail();
      cy.visit("/");
      control("open-login").click();
      credentials(email, "Incorrect1");
      control("auth-form").should("contain", "Email hoặc mật khẩu không đúng");
      control("account-menu").should("not.exist");
    });
  }
  it("recovers from a temporary service failure", () => {
    const email = seed();
    cy.visit("/");
    cy.intercept({ method: "POST", url: "**/auth/login", times: 1 }, { statusCode: 503 });
    control("open-login").click();
    credentials(email, "Password1");
    control("auth-form").should("contain", "Chưa kết nối");
    control("auth-submit").click();
    control("account-menu").should("be.visible");
  });
});

describe("UC2.3 - Logout", () => {
  function signOut() {
    control("account-menu").click();
    control("logout").click();
    control("open-login").should("be.visible");
  }
  it("returns home from a private page", () => {
    register("ROOM_SEEKER");
    cy.get('header a[href="/phong-da-luu"]').click();
    cy.contains("Bạn chưa lưu phòng nào.").should("be.visible");
    signOut();
    cy.location("pathname").should("eq", "/");
  });
  it("keeps guest state after reload", () => {
    register("LISTING_PROVIDER");
    signOut();
    cy.reload();
    control("open-login").should("be.visible");
  });
  it("blocks private content after Back", () => {
    register("ROOM_SEEKER");
    cy.get('header a[href="/phong-da-luu"]').click();
    cy.contains("Bạn chưa lưu phòng nào.").should("be.visible");
    accountMenu();
    control("change-password").click();
    control("password-form").should("exist");
    signOut();
    cy.go("back");
    cy.contains("Vui lòng đăng nhập để tiếp tục.").should("be.visible");
  });
  it("keeps the session available to retry a failed logout", () => {
    register("ROOM_SEEKER");
    cy.intercept({ method: "POST", url: "**/auth/logout", times: 1 }, { statusCode: 503 });
    accountMenu();
    control("logout").click();
    cy.contains("Chưa đăng xuất được. Vui lòng thử lại.").should("be.visible");
    control("account-menu").should("be.visible");
  });
  it("allows a provider to log in again", () => {
    const email = register("LISTING_PROVIDER");
    signOut();
    control("open-login").click();
    credentials(email, "Password1");
    accountMenu();
    control("my-listings").click();
    cy.contains("h1", "Tin của tôi").should("be.visible");
  });
});

describe("UC2.4 - Password validation", () => {
  for (const [next, confirmation, error] of [
    ["Pass123", "Pass123", "ít nhất 8 ký tự"],
    ["Password1", "Password1", "cần khác mật khẩu hiện tại"],
    ["Password2", "", "Nhập lại mật khẩu mới"],
    ["Password2", "Password3", "Mật khẩu không khớp"],
    ["abcdefgh", "abcdefgh", "có cả chữ và số"],
  ]) {
    it("rejects " + next + " with confirmation " + confirmation, () => {
      register("ROOM_SEEKER");
      accountMenu();
      control("change-password").click();
      control("password-form").within(() => {
        cy.get('[name="currentPassword"]').type("Password1");
        cy.get('[name="newPassword"]').type(next);
        if (confirmation) cy.get('[name="passwordConfirmation"]').type(confirmation);
      });
      control("password-save").click();
      control("password-form").should("contain", error);
      control("account-menu").should("exist");
    });
  }
});
