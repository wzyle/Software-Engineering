export function roomId(value: string | number): string {
  const id = String(value).toLowerCase();
  if (!/^\d{1,4}$/.test(id) || Number(id) < 1 || Number(id) > 14) return id;
  return `65f0c0de${"0".repeat(13)}${Number(id).toString(16).padStart(3, "0")}`;
}

export const isRoomId = (value: string): boolean => /^[a-f0-9]{24}$/i.test(value);
export const roomNumber = (id: string): number => Number.parseInt(id.slice(-6), 16) || 0;
