import type { Room, RoomStatus } from "../../domain/room.js";
import demoRoomPhotos from "./demo-room-photos.json" with { type: "json" };

interface RoomSeed {
  id: string;
  title: string;
  address: string;
  district: string;
  lat: number;
  lng: number;
  price: number;
  area: number;
  dimensions: string;
  amenities: string[];
  fees: [electricity: number, water: number, internet: number, parking: number];
  depositMonths: number;
  pros: string;
  cons: string;
  /** [quiet, traffic] ratings from the prototype, higher quiet is better */
  environment: [quiet: number, traffic: number];
  host: string;
  phone: string;
  /** Defaults to AVAILABLE */
  status?: RoomStatus;
}

const SEEDS: RoomSeed[] = [
  {
    id: "1",
    title: "Phòng có gác gần Bách Khoa",
    address: "125/4 Tô Hiến Thành, P.13, Quận 10",
    district: "Quận 10",
    lat: 10.7742,
    lng: 106.6665,
    price: 3800000,
    area: 22,
    dimensions: "4 × 5,5 m",
    amenities: ["Máy lạnh", "Gác lửng", "WC riêng", "Giờ giấc tự do", "Chỗ để xe"],
    fees: [3800, 100000, 100000, 0],
    depositMonths: 1,
    environment: [6, 5],
    pros: "Đúng ngân sách, có máy lạnh và gác.",
    cons: "Không có máy giặt riêng.",
    host: "Chị Lan",
    phone: "0909 412 128",
  },
  {
    id: "2",
    title: "Phòng mới sơn Nguyễn Chí Thanh",
    address: "48 Nguyễn Chí Thanh, P.9, Quận 5",
    district: "Quận 5",
    lat: 10.7576,
    lng: 106.66,
    price: 3200000,
    area: 18,
    dimensions: "3,6 × 5 m",
    amenities: ["Máy lạnh", "Gác lửng", "WC riêng", "Máy giặt"],
    fees: [3500, 80000, 120000, 100000],
    depositMonths: 1,
    environment: [5, 6],
    pros: "Giá thấp, có máy giặt chung.",
    cons: "Phòng nhỏ, phải trả phí giữ xe.",
    host: "Cô Hạnh",
    phone: "0912 556 703",
  },
  {
    id: "3",
    title: "Phòng có bếp riêng Lý Thường Kiệt",
    address: "312/8 Lý Thường Kiệt, P.14, Quận 10",
    district: "Quận 10",
    lat: 10.765,
    lng: 106.659,
    price: 3600000,
    area: 25,
    dimensions: "5 × 5 m",
    amenities: ["Máy lạnh", "WC riêng", "Bếp riêng", "Máy giặt", "Chỗ để xe"],
    fees: [4000, 100000, 0, 50000],
    depositMonths: 2,
    environment: [5, 7],
    pros: "Rất gần trường, có bếp riêng.",
    cons: "Cọc 2 tháng.",
    host: "Anh Tuấn",
    phone: "0938 221 490",
  },
  {
    id: "4",
    title: "Phòng yên tĩnh Xô Viết Nghệ Tĩnh",
    address: "76 Xô Viết Nghệ Tĩnh, P.21, Bình Thạnh",
    district: "Bình Thạnh",
    lat: 10.8045,
    lng: 106.711,
    price: 2900000,
    area: 20,
    dimensions: "4 × 5 m",
    amenities: ["Máy lạnh", "Máy giặt", "Chỗ để xe"],
    fees: [3500, 100000, 100000, 0],
    depositMonths: 1,
    environment: [8, 4],
    pros: "Giá rẻ, khu yên tĩnh.",
    cons: "Xa các trường đại học nội thành.",
    host: "Chú Hải",
    phone: "0977 130 842",
  },
  {
    id: "5",
    title: "Phòng rộng gần Làng Đại học",
    address: "24 Võ Văn Ngân, Linh Chiểu, Thủ Đức",
    district: "Thủ Đức",
    lat: 10.85,
    lng: 106.765,
    price: 3500000,
    area: 25,
    dimensions: "5 × 5 m",
    amenities: ["Máy lạnh", "Gác lửng", "Chỗ để xe"],
    fees: [3500, 100000, 100000, 0],
    depositMonths: 1,
    environment: [7, 3],
    pros: "Phòng rộng, giá hợp lý.",
    cons: "Xa trung tâm Quận 1 và Quận 10.",
    host: "Chị Mai",
    phone: "0903 778 215",
  },
  {
    id: "6",
    title: "Phòng khóa vân tay Quang Trung",
    address: "190 Quang Trung, P.10, Gò Vấp",
    district: "Gò Vấp",
    lat: 10.834,
    lng: 106.664,
    price: 3900000,
    area: 24,
    dimensions: "4 × 6 m",
    amenities: ["Máy lạnh", "Chỗ để xe", "Giờ giấc tự do"],
    fees: [3800, 100000, 100000, 50000],
    depositMonths: 1,
    environment: [6, 6],
    pros: "An ninh tốt, giờ giấc tự do.",
    cons: "Không có gác, không có máy giặt.",
    host: "Anh Dũng",
    phone: "0916 345 009",
  },
  {
    id: "7",
    title: "Phòng trung tâm Cách Mạng Tháng 8",
    address: "210 Cách Mạng Tháng 8, P.10, Quận 3",
    district: "Quận 3",
    lat: 10.779,
    lng: 106.68,
    price: 4400000,
    area: 20,
    dimensions: "4 × 5 m",
    amenities: ["Máy lạnh", "Giờ giấc tự do"],
    fees: [3800, 100000, 100000, 100000],
    depositMonths: 1,
    environment: [4, 8],
    pros: "Vị trí trung tâm, giờ giấc tự do.",
    cons: "Tiện nghi cơ bản.",
    host: "Cô Thủy",
    phone: "0908 664 127",
  },
  {
    id: "8",
    title: "Phòng có gác An Dương Vương",
    address: "95 An Dương Vương, P.9, Quận 5",
    district: "Quận 5",
    lat: 10.758,
    lng: 106.672,
    price: 4300000,
    area: 21,
    dimensions: "3,5 × 6 m",
    amenities: ["Máy lạnh", "Gác lửng", "Máy giặt"],
    fees: [3500, 90000, 100000, 0],
    depositMonths: 1,
    environment: [6, 5],
    pros: "Có gác, giữ xe miễn phí.",
    cons: "Cọc 1 tháng, chưa có WC riêng.",
    host: "Chị Hoa",
    phone: "0935 801 366",
  },
  {
    id: "9",
    title: "Phòng nhỏ giá rẻ 3 Tháng 2",
    address: "57/2 Đường 3 Tháng 2, P.11, Quận 10",
    district: "Quận 10",
    lat: 10.77,
    lng: 106.67,
    price: 2700000,
    area: 16,
    dimensions: "3,2 × 5 m",
    amenities: ["Máy lạnh"],
    fees: [3800, 100000, 0, 50000],
    depositMonths: 1,
    environment: [4, 8],
    pros: "Rẻ nhất khu vực.",
    cons: "Phòng nhỏ, ít tiện nghi.",
    host: "Anh Phúc",
    phone: "0989 512 044",
  },
  {
    id: "10",
    title: "Phòng ban công Nguyễn Thị Minh Khai",
    address: "88 Nguyễn Thị Minh Khai, P.6, Quận 3",
    district: "Quận 3",
    lat: 10.786,
    lng: 106.692,
    price: 4500000,
    area: 28,
    dimensions: "4 × 7 m",
    amenities: ["Máy lạnh", "WC riêng", "Bếp riêng", "Chỗ để xe"],
    fees: [4000, 100000, 100000, 0],
    depositMonths: 2,
    environment: [4, 8],
    pros: "Rộng, có ban công thoáng.",
    cons: "Giá cao hơn ngân sách.",
    host: "Cô Lệ",
    phone: "0902 337 581",
  },
  {
    id: "11",
    title: "Phòng đủ nội thất Trần Hưng Đạo",
    address: "203 Trần Hưng Đạo, P.Cô Giang, Quận 1",
    district: "Quận 1",
    lat: 10.764,
    lng: 106.695,
    price: 5200000,
    area: 32,
    dimensions: "4 × 8 m",
    amenities: ["Máy lạnh", "WC riêng", "Bếp riêng", "Máy giặt", "Giờ giấc tự do"],
    fees: [4000, 120000, 100000, 100000],
    depositMonths: 2,
    environment: [3, 9],
    pros: "Gần ga metro Bến Thành, nội thất đầy đủ.",
    cons: "Giá cao, cọc 2 tháng.",
    host: "Anh Khoa",
    phone: "0918 270 663",
  },
  {
    id: "12",
    title: "Phòng gần Văn Thánh Điện Biên Phủ",
    address: "142 Điện Biên Phủ, P.25, Bình Thạnh",
    district: "Bình Thạnh",
    lat: 10.798,
    lng: 106.706,
    price: 3300000,
    area: 22,
    dimensions: "4 × 5,5 m",
    amenities: ["Gác lửng", "Giờ giấc tự do", "Chỗ để xe"],
    fees: [3500, 100000, 100000, 0],
    depositMonths: 1,
    environment: [7, 5],
    pros: "Gần ga metro Văn Thánh.",
    cons: "Không có máy lạnh.",
    host: "Chị Thảo",
    phone: "0945 618 902",
  },
  {
    id: "13",
    title: "Phòng đã cho thuê Lê Hồng Phong",
    address: "45 Lê Hồng Phong, P.2, Quận 5",
    district: "Quận 5",
    lat: 10.7615,
    lng: 106.6745,
    price: 3100000,
    area: 20,
    dimensions: "4 × 5 m",
    amenities: ["Máy lạnh", "WC riêng"],
    fees: [3500, 100000, 100000, 0],
    depositMonths: 1,
    environment: [5, 6],
    pros: "Gần chợ, có máy lạnh.",
    cons: "Đã có người thuê.",
    host: "Cô Nga",
    phone: "0901 234 567",
    status: "RENTED",
  },
  {
    id: "14",
    title: "Phòng đã gỡ tin Nguyễn Tri Phương",
    address: "12 Nguyễn Tri Phương, P.4, Quận 10",
    district: "Quận 10",
    lat: 10.7675,
    lng: 106.6685,
    price: 3000000,
    area: 18,
    dimensions: "3,6 × 5 m",
    amenities: ["Máy lạnh"],
    fees: [3800, 100000, 0, 50000],
    depositMonths: 1,
    environment: [4, 7],
    pros: "Giá thấp.",
    cons: "Chủ nhà đã gỡ tin.",
    host: "Chú Bảy",
    phone: "0902 345 678",
    status: "REMOVED",
  },
];

const CREATED_AT = new Date("2026-11-01T08:00:00.000Z");
const UPDATED_AT = new Date("2026-11-12T09:30:00.000Z");

/** Fixed ObjectId of the n-th sample room, so every environment seeds the same records. */
export function seedRoomId(n: number): string {
  return `65f0c0de${"0".repeat(13)}${n.toString(16).padStart(3, "0")}`;
}

function toRoom(seed: RoomSeed): Room {
  const [electricity, water, internet, parking] = seed.fees;
  const [quiet, traffic] = seed.environment;
  const photo = (demoRoomPhotos as Partial<Record<string, string>>)[seed.id];
  return {
    id: seedRoomId(Number(seed.id)),
    title: seed.title,
    address: seed.address,
    district: seed.district,
    location: { lat: seed.lat, lng: seed.lng },
    price: seed.price,
    area: seed.area,
    dimensions: seed.dimensions,
    roomType: "PHONG_TRO",
    amenities: seed.amenities,
    fees: { electricity, water, internet, parking },
    depositMonths: seed.depositMonths,
    pros: seed.pros,
    cons: seed.cons,
    // The prototype stores "quiet" (higher is better); the API stores noise (higher is worse).
    noiseScore: 10 - quiet,
    trafficScore: traffic,
    host: { name: seed.host, phone: seed.phone, zalo: seed.phone.replace(/\s/g, "") },
    source: {
      name: `Nhóm cho thuê phòng ${seed.district}`,
      url: `https://example.com/tin-dang/phong-${seed.id}`,
    },
    images: photo ? [{ url: photo, order: 1 }] : [],
    status: seed.status ?? "AVAILABLE",
    // Deterministic placeholder in 70..95 until real moderation data exists.
    trustScore: 70 + ((Number(seed.id) * 7) % 26),
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

/**
 * The 12 sample rooms of the UI prototype plus one RENTED and one REMOVED room (to try the 410 and
 * 404 answers), as fresh objects on every call.
 */
export function createSeedRooms(): Room[] {
  return SEEDS.map(toRoom);
}
