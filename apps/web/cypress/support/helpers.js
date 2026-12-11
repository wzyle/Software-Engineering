// Selectors and small parsers shared by the specs.
export const CARDS = '[aria-busy="false"] > article';
export const BUDGET_LABEL = "Ngân sách tối đa (đ/tháng)";
export const BACH_KHOA = "ĐH Bách Khoa";

// "3.800.000đ" -> 3800000, taken from the first price in a card
export const priceOf = (el) => Number(el.innerText.match(/([\d.]+)đ/)[1].replace(/\./g, ""));
export const motoOf = (el) => Number(el.innerText.match(/(\d+) phút xe máy/)[1]);
