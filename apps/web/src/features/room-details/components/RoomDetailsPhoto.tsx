import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import styles from "./RoomDetails.module.css";

export function RoomDetailsPhoto({ src }: { src?: string }) {
  return (
    <figure className={styles.roomPhoto}>
      <PhotoPlaceholder src={src} className={styles.roomPhotoFill} />
      {src && <figcaption className={`text-caption ${styles.caption}`}>Ảnh minh họa</figcaption>}
    </figure>
  );
}
