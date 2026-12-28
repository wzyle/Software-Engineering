// UC2.11 to UC2.14: the listing provider's own listings.
// The image store is stubbed by scripts/e2e-stubs.mjs; everything else is the real API.
const PASSWORD = "Password1";
// Signature bytes for the API upload in publish(); the UI picks the fixture file.
const PHOTO = "cypress/fixtures/room.png";
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const control = (name) => cy.get(`[data-test="${name}"]`);
const field = (name) => control(`listing-${name}`);
const item = (title) => cy.contains('[data-test="listing-item"]', title);
const unique = (label) => `${label} ${Date.now()}-${Cypress._.random(1e5)}`;

function newUser(role = "LISTING_PROVIDER") {
  const email = `hm60-${Date.now()}-${Cypress._.random(1e6)}@example.com`;
  return cy
    .request("POST", "/api/v1/auth/register", {
      email,
      fullName: "Test HM60",
      role,
      password: PASSWORD,
      passwordConfirmation: PASSWORD,
    })
    .then(({ body }) => ({ email, accessToken: body.accessToken }));
}

const api = (user, method, url, body, failOnStatusCode = true) =>
  cy.request({
    method,
    url: `/api/v1${url}`,
    body,
    failOnStatusCode,
    auth: { bearer: user.accessToken },
  });

// Publishes through the real upload and create endpoints.
function publish(user, title = unique("Phòng kiểm thử"), photoCount = 1) {
  return cy.then(async () => {
    const headers = { Authorization: `Bearer ${user.accessToken}` };
    const images = [];
    for (let index = 0; index < photoCount; index += 1) {
      const form = new FormData();
      form.set("file", new Blob([PNG], { type: "image/png" }), `room-${index}.png`);
      const uploaded = await fetch("/api/v1/uploads", { method: "POST", headers, body: form });
      expect(uploaded.status).to.eq(201);
      images.push(await uploaded.json());
    }
    const created = await fetch("/api/v1/listings", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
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
      }),
    });
    expect(created.status).to.eq(201);
    return (await created.json()).room;
  });
}

function fillLogin(user) {
  cy.intercept("POST", "**/api/v1/auth/login").as("login");
  control("auth-form").find('[name="email"]').type(user.email);
  control("auth-form").find('[name="password"]').type(PASSWORD, { log: false });
  control("auth-submit").click();
  cy.wait("@login").its("response.statusCode").should("eq", 200);
}

function logIn(user) {
  control("open-login").click();
  fillLogin(user);
  control("account-menu").should("be.visible");
}

function openMyListings() {
  cy.intercept("GET", "**/api/v1/me/listings").as("mine");
  control("account-menu").click();
  control("my-listings").click();
  cy.contains("h1", "Tin của tôi").should("be.visible");
}

function signedInListings(user) {
  cy.visit("/");
  logIn(user);
  openMyListings();
}

function openEdit(title) {
  cy.intercept("GET", "**/api/v1/me/listings/*").as("own");
  item(title).find('[data-test="listing-edit"]').click();
  cy.wait("@own");
  field("title").should("have.value", title);
}

function openPostForm(user) {
  signedInListings(user);
  cy.contains("main a", "Đăng phòng mới").click();
  field("form").should("be.visible");
}

const addPhotos = (...names) =>
  field("photos").selectFile(
    names.map((fileName) => ({ contents: PHOTO, fileName, mimeType: "image/png" })),
  );

const pin = () => {
  field("open-map").click();
  field("pin-center").click();
  cy.contains("Đã ghim").should("be.visible");
};

function fillForm(title) {
  field("title").type(title);
  field("price").type("3800000");
  field("area").type("22");
  field("type").select("PHONG_TRO");
  field("address").type("Đường Tô Hiến Thành");
  field("district").select("Quận 10");
  addPhotos("room.png");
  field("name").type("Chị Lan");
  field("phone").type("0909412128");
}

beforeEach(() => {
  cy.intercept("GET", "https://res.cloudinary.com/**", { body: "" });
  cy.intercept("GET", "**/api/v1/rooms/*/nearby", { radiusMeters: 1000, items: [] });
});

it("keeps a tall cover from stretching search cards and changes each comparison photo independently", () => {
  const imageResponse = (width, height) => ({
    headers: { "content-type": "image/svg+xml" },
    body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#946600"/></svg>`,
  });
  const resultCard = (room) => cy.get(`article:has(a[href^="/phong/${room.id}"])`);
  const column = (room) => cy.get(`article[aria-label="${room.title}"]`);

  newUser().then((owner) => {
    publish(owner, unique("Phòng ảnh dọc"), 2).then((portrait) => {
      publish(owner, unique("Phòng ảnh ngang"), 2).then((landscape) => {
        cy.intercept("GET", "https://res.cloudinary.com/**", imageResponse(640, 320));
        cy.intercept("GET", portrait.images[0], imageResponse(320, 880));
        cy.request("POST", "/api/v1/searches", { budget: 1_000_000_000 }).then(({ body }) => {
          cy.visit(`/tim-phong?searchId=${body.searchId}`);
        });
        resultCard(portrait)
          .scrollIntoView()
          .find("img")
          .should(($image) => expect($image[0].naturalHeight).to.eq(880));
        resultCard(landscape)
          .scrollIntoView()
          .find("img")
          .should(($image) => expect($image[0].naturalHeight).to.eq(320));
        resultCard(portrait).then(($portrait) => {
          resultCard(landscape).should(($landscape) => {
            const portraitHeight = $portrait[0].getBoundingClientRect().height;
            const landscapeHeight = $landscape[0].getBoundingClientRect().height;
            expect(portraitHeight).to.be.closeTo(landscapeHeight, 2);
          });
        });
        resultCard(portrait).find('input[type="checkbox"]').check();
        resultCard(landscape).find('input[type="checkbox"]').check();
        cy.contains("button", "Xem so sánh").click();
        column(portrait).find("img").should("have.attr", "src", portrait.images[0]);
        column(landscape).find("img").should("have.attr", "src", landscape.images[0]);
        column(portrait).find('[aria-label="Ảnh tiếp theo"]').click();
        column(portrait).find("img").should("have.attr", "src", portrait.images[1]);
        column(landscape).find("img").should("have.attr", "src", landscape.images[0]);
        column(portrait).find('[aria-label="Ảnh trước"]').click();
        column(portrait).find("img").should("have.attr", "src", portrait.images[0]);
      });
    });
  });
});

describe("UC2.11 - View my listings", () => {
  it("UC2.11-01 shows an empty list to a new provider", () => {
    newUser().then((user) => {
      signedInListings(user);
      cy.contains("Bạn chưa có tin đăng nào.").should("be.visible");
      control("listing-item").should("not.exist");
    });
  });

  it("UC2.11-02 shows each listing with its status, price and address", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        item(room.title)
          .should("contain", "Còn trống")
          .and("contain", "3.800.000")
          .and("contain", "Đường Tô Hiến Thành");
      });
    });
  });

  it("UC2.11-03 shows only the signed-in provider's listings", () => {
    newUser().then((a) => {
      newUser().then((b) => {
        publish(a).then((mine) => {
          publish(b).then((other) => {
            signedInListings(a);
            control("listing-item").should("have.length", 1).and("contain", mine.title);
            cy.contains(other.title).should("not.exist");
          });
        });
      });
    });
  });

  it("UC2.11-04 refuses a room seeker", () => {
    newUser("ROOM_SEEKER").then((user) => {
      cy.visit("/");
      logIn(user);
      control("account-menu").click();
      control("my-listings").click();
      cy.contains("Tin đăng của tôi dành cho người đăng tin.").should("be.visible");
      control("listing-item").should("not.exist");
      api(user, "GET", "/me/listings", undefined, false).its("status").should("eq", 403);
    });
  });

  it("UC2.11-05 asks a guest to sign in, then shows the list", () => {
    newUser().then((user) => {
      cy.visit("/tin-cua-toi");
      cy.contains("Vui lòng đăng nhập để tiếp tục.").should("be.visible");
      cy.contains("main button, .wrap button", "Đăng nhập").click();
      fillLogin(user);
      cy.contains("h1", "Tin của tôi").should("be.visible");
    });
  });

  it("UC2.11-06 recovers from a failed load", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        let fail = true;
        cy.intercept("GET", "**/api/v1/me/listings", (req) => {
          if (fail) req.reply(500, {});
          else req.continue();
        });
        signedInListings(user);
        cy.contains("Không thể tải danh sách tin đăng.").should("be.visible");
        cy.then(() => (fail = false));
        cy.contains("button", "Thử lại").click();
        item(room.title).should("be.visible");
      });
    });
  });
});

describe("UC2.12 - Edit listing", () => {
  beforeEach(() => cy.intercept("PATCH", "**/api/v1/listings/*").as("update"));

  it("UC2.12-01 opens the published values and saves only after a change", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        openEdit(room.title);
        field("price").should("have.value", "3.800.000");
        field("area").should("have.value", "22");
        field("district").should("have.value", "Quận 10");
        field("submit").should("be.disabled");
        field("price").clear().type("4100000");
        field("submit").should("be.enabled").click();
        cy.wait("@update").its("response.statusCode").should("eq", 200);
        cy.contains("Đã cập nhật tin đăng").should("be.visible");
        item(room.title).should("contain", "4.100.000");
        cy.request(`/api/v1/rooms/${room.id}`).its("body.room.price").should("eq", 4100000);
      });
    });
  });

  it("UC2.12-02 blocks invalid values", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        openEdit(room.title);
        field("title").clear().type("Ngắn");
        field("price").clear();
        field("submit").click();
        cy.contains("Tiêu đề cần ít nhất 10 ký tự.").should("be.visible");
        cy.contains("Nhập giá thuê.").should("be.visible");
        cy.contains("Còn 2 mục cần sửa").should("be.visible");
        cy.get("@update.all").should("have.length", 0);
      });
    });
  });

  it("clears the original post link and keeps it empty after reopening the edit form", () => {
    newUser().then((owner) => {
      publish(owner).then((room) => {
        signedInListings(owner);
        openEdit(room.title);
        field("source").should("have.value", room.source.url).clear();
        field("submit").should("be.enabled").click();
        cy.wait("@update").then(({ request, response }) => {
          expect(request.body.sourceUrl).to.eq(null);
          expect(response.statusCode).to.eq(200);
          expect(response.body.room.source.url).to.eq("");
        });
        openEdit(room.title);
        field("source").should("have.value", "");
        field("zalo").should("have.value", "");
      });
    });
  });

  it("UC2.12-03 discards changes only after confirmation", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        openEdit(room.title);
        field("price").clear().type("9000000");
        field("cancel").click();
        cy.contains('[role="dialog"] button', "Tiếp tục chỉnh sửa").click();
        field("price").should("have.value", "9.000.000");
        field("cancel").click();
        cy.contains('[role="dialog"] button', "Bỏ thông tin").click();
        item(room.title).should("contain", "3.800.000");
        cy.get("@update.all").should("have.length", 0);
      });
    });
  });

  it("UC2.12-04 marks a room rented and opens it again", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        item(room.title).find('[data-test="listing-toggle"]').click();
        cy.wait("@update").its("response.statusCode").should("eq", 200);
        item(room.title).should("contain", "Đã cho thuê");
        // A rented room answers 410 to the public.
        cy.request({ url: `/api/v1/rooms/${room.id}`, failOnStatusCode: false })
          .its("status")
          .should("eq", 410);
        item(room.title).find('[data-test="listing-toggle"]').click();
        item(room.title).should("contain", "Còn trống");
        cy.request(`/api/v1/rooms/${room.id}`).its("status").should("eq", 200);
      });
    });
  });

  it("UC2.12-05 asks for a pin when the new address cannot be located", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        openEdit(room.title);
        field("address").clear().type("Hẻm không số");
        field("submit").click();
        cy.wait("@update").its("response.statusCode").should("eq", 422);
        cy.contains("Chưa xác định được tọa độ.").should("be.visible");
        field("pin-center").click();
        field("submit").click();
        cy.wait("@update").its("response.statusCode").should("eq", 200);
        item(room.title).should("contain", "Hẻm không số");
      });
    });
  });

  it("UC2.12-06 does not open another provider's listing", () => {
    newUser().then((owner) => {
      newUser().then((other) => {
        publish(owner).then((room) => {
          api(other, "GET", `/me/listings/${room.id}`, undefined, false)
            .its("status")
            .should("eq", 404);
          api(other, "PATCH", `/listings/${room.id}`, { price: 1 }, false)
            .its("status")
            .should("eq", 404);
          cy.request(`/api/v1/rooms/${room.id}`).its("body.room.price").should("eq", 3800000);
        });
      });
    });
  });

  it("UC2.12-07 replaces the photo of a listing", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        openEdit(room.title);
        cy.get('[aria-label="Bỏ ảnh 1"]').click();
        field("submit").click();
        cy.contains("Thêm ít nhất 1 ảnh phòng.").should("be.visible");
        addPhotos("new.png");
        field("submit").click();
        cy.wait("@update").then(({ request, response }) => {
          expect(response.statusCode).to.eq(200);
          expect(request.body.images).to.have.length(1);
          expect(request.body.images[0].url).not.to.eq(room.images[0]);
        });
      });
    });
  });
});

describe("UC2.13 - Remove listing", () => {
  beforeEach(() => cy.intercept("DELETE", "**/api/v1/listings/*").as("remove"));

  const remove = (title) => {
    item(title).find('[data-test="listing-remove"]').click();
    control("listing-remove-confirm").click();
  };

  it("UC2.13-01 removes a listing after confirmation", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        remove(room.title);
        cy.wait("@remove").its("response.statusCode").should("eq", 204);
        cy.contains("Đã gỡ tin đăng khỏi hệ thống").should("be.visible");
        cy.contains("Bạn chưa có tin đăng nào.").should("be.visible");
      });
    });
  });

  it("UC2.13-02 keeps the listing when removal is cancelled", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        item(room.title).find('[data-test="listing-remove"]').click();
        cy.contains('[role="dialog"]', room.title).should("be.visible");
        control("listing-remove-cancel").click();
        cy.get('[role="dialog"]').should("not.exist");
        item(room.title).should("be.visible");
        cy.get("@remove.all").should("have.length", 0);
      });
    });
  });

  it("UC2.13-03 hides a removed listing from the public and the owner", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        signedInListings(user);
        remove(room.title);
        cy.wait("@remove");
        cy.request({ url: `/api/v1/rooms/${room.id}`, failOnStatusCode: false })
          .its("status")
          .should("eq", 404);
        api(user, "GET", `/me/listings/${room.id}`, undefined, false)
          .its("status")
          .should("eq", 404);
        cy.visit(`/phong/${room.id}`);
        cy.contains("h1", room.title).should("not.exist");
      });
    });
  });

  it("UC2.13-04 tells a seeker that a saved listing was removed", () => {
    newUser().then((owner) => {
      newUser("ROOM_SEEKER").then((seeker) => {
        publish(owner).then((room) => {
          api(seeker, "PUT", `/me/saved-rooms/${room.id}`);
          api(owner, "DELETE", `/listings/${room.id}`).its("status").should("eq", 204);
          cy.visit("/");
          logIn(seeker);
          cy.get('header a[href="/phong-da-luu"]').click();
          control("saved-room").should("contain", "Tin đăng đã gỡ");
        });
      });
    });
  });

  it("UC2.13-05 keeps the listing when removal fails, then allows a retry", () => {
    newUser().then((user) => {
      publish(user).then((room) => {
        let fail = true;
        cy.intercept("DELETE", "**/api/v1/listings/*", (req) => {
          if (fail) req.reply(500, {});
          else req.continue();
        });
        signedInListings(user);
        remove(room.title);
        cy.contains("Gỡ tin thất bại").should("be.visible");
        item(room.title).should("be.visible");
        cy.then(() => (fail = false));
        control("listing-remove-confirm").click();
        cy.contains("Bạn chưa có tin đăng nào.").should("be.visible");
      });
    });
  });
});

describe("UC2.14 - Submit listing", () => {
  // Uploads are not intercepted: Cypress re-encodes the multipart body and corrupts the image.
  beforeEach(() => cy.intercept("POST", "**/api/v1/listings").as("create"));

  const publishedRoom = () =>
    cy.wait("@create").then(({ response }) => {
      expect(response.statusCode).to.eq(201);
      return response.body.room;
    });

  it("UC2.14-01 publishes a listing with a pinned location", () => {
    newUser().then((user) => {
      const title = unique("Phòng mới đăng");
      openPostForm(user);
      fillForm(title);
      cy.contains("label", "Máy lạnh").click();
      field("electricity").type("3800");
      pin();
      field("submit").click();
      publishedRoom().then((room) => {
        expect(room.price).to.eq(3800000);
        expect(room.amenities).to.deep.eq(["Máy lạnh"]);
        expect(room.fees.electricity).to.eq(3800);
      });
      cy.contains("Đã đăng tin").should("be.visible");
      item(title).should("contain", "Còn trống");
    });
  });

  it("publishes without either link and shows both photos to a signed-in seeker after reload", () => {
    const title = unique("Phòng có hai ảnh");
    cy.intercept("GET", "https://res.cloudinary.com/**", { fixture: "room.png" });
    newUser().then((owner) => {
      newUser("ROOM_SEEKER").then((seeker) => {
        openPostForm(owner);
        fillForm(title);
        addPhotos("second.png");
        pin();
        field("source").should("have.value", "");
        field("zalo").should("have.value", "");
        field("submit").click();
        publishedRoom().then((room) => {
          expect(room.source.url).to.eq("");
          expect(room.images).to.have.length(2);
          expect(room.images[0]).not.to.eq(room.images[1]);
          item(title).should("be.visible");
          cy.reload();
          item(title).should("be.visible");
          control("account-menu").click();
          control("logout").click();
          control("open-login").should("be.visible");
          cy.reload();
          control("open-login").should("be.visible");
          logIn(seeker);

          cy.visit(`/phong/${room.id}`);
          cy.intercept("GET", "**/api/v1/me/saved-rooms").as("restoredSavedRooms");
          cy.reload();
          cy.wait("@restoredSavedRooms");
          control("account-menu").should("be.visible");
          control("room-gallery-preview").find("img").should("have.attr", "src", room.images[0]);
          control("room-gallery-thumbnail").should("have.length", 2).eq(1).click();
          control("room-gallery-preview").find("img").should("have.attr", "src", room.images[1]);
          control("room-gallery-preview")
            .find("img")
            .should(($image) => {
              expect($image[0].naturalWidth).to.be.greaterThan(0);
            });
          control("room-gallery-thumbnail").eq(0).click();
          control("room-gallery-preview").find("img").should("have.attr", "src", room.images[0]);

          control("save-room").filter(":visible").click();
          control("save-room").filter(":visible").should("contain", "Đã lưu");
          cy.reload();
          control("account-menu").should("be.visible");
          control("save-room").filter(":visible").should("contain", "Đã lưu");
        });
      });
    });
  });

  it("UC2.14-02 fills the form from a description", () => {
    newUser().then((user) => {
      openPostForm(user);
      cy.contains("button", "Dùng đoạn mẫu").click();
      field("autofill").click();
      cy.contains("Đã điền").should("be.visible");
      field("price").should("have.value", "3.800.000");
      field("area").should("have.value", "22");
      field("district").should("have.value", "Quận 10");
      field("address").should("contain.value", "125/4 Tô Hiến Thành");
      field("phone").should("have.value", "0909412128");
      field("water").should("have.value", "100.000");
      field("parking").should("have.value", "0");
      addPhotos("room.png");
      field("source").type("https://example.com/post");
      pin();
      field("submit").click();
      publishedRoom().its("title").should("contain", "Quận 10");
    });
  });

  it("UC2.14-03 lists every missing field and sends nothing", () => {
    newUser().then((user) => {
      openPostForm(user);
      field("submit").click();
      [
        "Nhập tiêu đề tin đăng.",
        "Nhập giá thuê.",
        "Nhập diện tích.",
        "Chọn loại phòng.",
        "Nhập địa chỉ phòng.",
        "Chọn quận/huyện.",
        "Thêm ít nhất 1 ảnh phòng.",
        "Nhập tên người liên hệ.",
        "Nhập số điện thoại.",
      ].forEach((message) => cy.contains(message).should("exist"));
      cy.contains("Còn 9 mục cần sửa").should("be.visible");
      cy.get("@create.all").should("have.length", 0);
    });
  });

  it("UC2.14-04 rejects a wrong file type and keeps at most 8 photos", () => {
    newUser().then((user) => {
      openPostForm(user);
      field("photos").selectFile({
        contents: Cypress.Buffer.from("text"),
        fileName: "note.txt",
        mimeType: "text/plain",
      });
      cy.contains("Ảnh phải là JPG, PNG hoặc WebP").should("be.visible");
      addPhotos(...Cypress._.times(9, (i) => `${i}.png`));
      cy.contains("8/8 ảnh").should("be.visible");
      cy.contains("Tối đa 8 ảnh mỗi tin.").should("be.visible");
      cy.get('[aria-label="Bỏ ảnh 8"]').click();
      cy.contains("7/8 ảnh").should("be.visible");
    });
  });

  it("UC2.14-05 asks for a pin when the address cannot be located", () => {
    newUser().then((user) => {
      openPostForm(user);
      fillForm(unique("Phòng cần ghim"));
      field("submit").click();
      cy.wait("@create").its("response.statusCode").should("eq", 422);
      cy.contains("Chưa xác định được tọa độ.").should("be.visible");
      field("pin-center").click();
      field("submit").click();
      publishedRoom();
    });
  });

  it("UC2.14-06 restores the unsent draft and can discard it", () => {
    newUser().then((user) => {
      openPostForm(user);
      field("title").type("Phòng đang soạn dở");
      field("cancel").click();
      cy.contains('[role="dialog"] button', "Giữ nháp và thoát").click();
      cy.contains("main a", "Đăng phòng mới").click();
      cy.contains("Đã mở lại bản nháp").should("be.visible");
      field("title").should("have.value", "Phòng đang soạn dở");
      cy.contains("button", "Xóa nháp, nhập lại").click();
      field("title").should("have.value", "");
    });
  });

  it("UC2.14-07 asks a guest to sign in and keeps what was typed", () => {
    newUser().then((user) => {
      const title = unique("Phòng của khách");
      cy.visit("/dang-tin");
      fillForm(title);
      field("submit").click();
      cy.contains("Vui lòng đăng nhập bằng tài khoản chủ trọ để đăng tin.").should("exist");
      fillLogin(user);
      field("title").should("have.value", title);
      cy.get("@create.all").should("have.length", 0);
    });
  });

  it("UC2.14-08 keeps the form after a failed upload and retries", () => {
    newUser().then((user) => {
      cy.intercept(
        { method: "POST", url: "**/api/v1/uploads", times: 1 },
        { statusCode: 500, body: {} },
      );
      openPostForm(user);
      fillForm(unique("Phòng thử lại"));
      pin();
      field("submit").click();
      cy.contains("Chưa tải được ảnh. Bạn có thể thử lại.").should("be.visible");
      field("submit").click();
      publishedRoom();
    });
  });
});
