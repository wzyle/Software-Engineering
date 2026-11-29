export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super(`Homie API returned HTTP ${status}`);
    this.name = "ApiError";
  }
}

/** The message shown for each error of the API contract. */
export function errorMessage(error: unknown, fallback = "Chưa tải được dữ liệu. Thử lại nhé.") {
  if (!(error instanceof ApiError)) return fallback;
  if (error.code === "QUERY_NOT_UNDERSTOOD") {
    return "Chưa hiểu yêu cầu tìm phòng. Thử nhập ngân sách, khu vực, tiện nghi hoặc “gần” một địa điểm.";
  }
  if (error.status === 400) return "Yêu cầu chưa hợp lệ. Kiểm tra lại điều kiện tìm rồi thử lại.";
  if (error.status === 404) return "Lượt tìm hoặc phòng này không còn tồn tại.";
  if (error.status === 410) return "Phòng này đã được thuê.";
  if (error.status === 422) {
    return "Không xử lý được yêu cầu. Điểm đến phải ở TP.HCM, tối đa 3 điểm; chỉ so sánh 2 đến 4 phòng khác nhau trong cùng lượt tìm.";
  }
  return fallback;
}
