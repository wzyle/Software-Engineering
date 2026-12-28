import { useState } from "react";
import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import styles from "./RoomDetails.module.css";

export function RoomDetailsPhoto({ images = [] }: { images?: readonly string[] }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const index = selectedIndex < images.length ? selectedIndex : 0;
  const src = images[index];

  return (
    <div data-test="room-gallery">
      <figure className={styles.roomPhoto} data-test="room-gallery-preview">
        <PhotoPlaceholder
          src={src}
          label={src ? `Ảnh phòng ${index + 1}` : undefined}
          className={styles.roomPhotoFill}
        />
        {src && (
          <figcaption className={`text-caption ${styles.caption}`} aria-live="polite">
            {images.length > 1 ? `Ảnh ${index + 1} / ${images.length}` : "Ảnh minh họa"}
          </figcaption>
        )}
      </figure>
      {images.length > 1 && (
        <div className={styles.photoThumbnails}>
          {images.map((image, photoIndex) => (
            <button
              key={photoIndex}
              type="button"
              className={styles.photoThumbnail}
              data-test="room-gallery-thumbnail"
              aria-label={`Xem ảnh ${photoIndex + 1} trên ${images.length}`}
              aria-pressed={photoIndex === index}
              onClick={() => setSelectedIndex(photoIndex)}
            >
              <PhotoPlaceholder src={image} iconSize={18} className={styles.photoThumbnailFill} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
