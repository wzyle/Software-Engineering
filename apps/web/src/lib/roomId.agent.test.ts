import { describe, expect, it } from "vitest";
import { isRoomId, roomId, roomNumber } from "./roomId";

describe("Normal", () => {
  it("maps a numeric room selection to its fixed seed ID", () => {
    expect(roomId(5)).toBe("65f0c0de0000000000000005");
  });

  it("reads a string selection as decimal even when the ID ends in a letter", () => {
    expect(roomId("12")).toBe("65f0c0de000000000000000c");
  });

  it("accepts leading zeros in a room selection", () => {
    expect(roomId("007")).toBe("65f0c0de0000000000000007");
  });

  it("preserves a lowercase ObjectId from outside the sample rooms", () => {
    const id = "507f1f77bcf86cd799439011";
    expect(isRoomId(id)).toBe(true);
    expect(roomId(id)).toBe(id);
  });

  it("accepts mixed case hexadecimal IDs and normalizes them to lowercase", () => {
    const id = "65F0c0DE000000000000000A";
    expect(isRoomId(id)).toBe(true);
    expect(roomId(id)).toBe("65f0c0de000000000000000a");
  });

  it("reads the room number from a hexadecimal seed ID", () => {
    expect(roomNumber("65f0c0de000000000000000D")).toBe(13);
  });
});

describe("Boundary (BVA)", () => {
  it("handles empty input without selecting a room", () => {
    expect(roomId("")).toBe("");
    expect(isRoomId("")).toBe(false);
    expect(roomNumber("")).toBe(0);
  });

  it("maps the first two rooms and leaves zero unmapped", () => {
    expect(roomId(0)).toBe("0");
    expect(roomId("0000")).toBe("0000");
    expect(roomId(1)).toBe("65f0c0de0000000000000001");
    expect(roomId(2)).toBe("65f0c0de0000000000000002");
  });

  it("maps the last two rooms and leaves the next number unmapped", () => {
    expect(roomId(13)).toBe("65f0c0de000000000000000d");
    expect(roomId(14)).toBe("65f0c0de000000000000000e");
    expect(roomId(15)).toBe("15");
  });

  it("limits padded room selections to four digits", () => {
    expect(roomId("014")).toBe("65f0c0de000000000000000e");
    expect(roomId("0014")).toBe("65f0c0de000000000000000e");
    expect(roomId("00014")).toBe("00014");
  });

  it("requires exactly 24 hexadecimal characters", () => {
    expect(isRoomId("a".repeat(23))).toBe(false);
    expect(isRoomId("a".repeat(24))).toBe(true);
    expect(isRoomId("a".repeat(25))).toBe(false);
  });

  it("accepts an all-zero ObjectId and decodes zero", () => {
    const id = "000000000000000000000000";
    expect(isRoomId(id)).toBe(true);
    expect(roomId(id)).toBe(id);
    expect(roomNumber(id)).toBe(0);
  });

  it("decodes only the final six hexadecimal digits across a rollover", () => {
    expect(roomNumber("000000000000000000000001")).toBe(1);
    expect(roomNumber("000000000000000000fffffe")).toBe(16_777_214);
    expect(roomNumber("000000000000000000ffffff")).toBe(16_777_215);
    expect(roomNumber("000000000000000001000000")).toBe(0);
  });
});

describe("Errors", () => {
  it("leaves negative and fractional numbers unmapped", () => {
    expect(roomId(-1)).toBe("-1");
    expect(roomId(1.5)).toBe("1.5");
  });

  it("does not interpret signs, whitespace or scientific notation as room selections", () => {
    expect(roomId("+1")).toBe("+1");
    expect(roomId(" 1 ")).toBe(" 1 ");
    expect(roomId("1E1")).toBe("1e1");
  });

  it("rejects non-hexadecimal characters even at the correct length", () => {
    expect(isRoomId("g5f0c0de0000000000000001")).toBe(false);
    expect(isRoomId("65f0c0de000000000000000 ")).toBe(false);
  });

  it("rejects a short room selection as a full ID", () => {
    expect(isRoomId("14")).toBe(false);
  });

  it("returns zero when the suffix has no hexadecimal digits", () => {
    expect(roomNumber("65f0c0de0000000000zzzzzz")).toBe(0);
  });
});
