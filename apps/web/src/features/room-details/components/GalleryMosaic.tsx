import { Button } from "@/components/ui/Button";
import { PhotoPlaceholder } from "@/components/ui/PhotoPlaceholder";
import styles from "./RoomDetails.module.css";

interface GalleryMosaicProps {
  captions: readonly string[];
  photoCount: number;
}

function Caption({ text }: { text: string | undefined }) {
  return text ? <span className={`text-caption ${styles.caption}`}>{text}</span> : null;
}

/** Photo grid at the top of the page: one large photo and two smaller ones. */
export function GalleryMosaic({ captions, photoCount }: GalleryMosaicProps) {
  return (
    <div className={styles.mosaic}>
      <div className={`${styles.tile} ${styles.tileTall}`}>
        <PhotoPlaceholder label="Ảnh phòng 1" style={{ height: "100%" }} />
        <Caption text={captions[0]} />
      </div>
      <div className={styles.tile}>
        <PhotoPlaceholder iconSize={20} style={{ height: "100%" }} />
        <Caption text={captions[1]} />
      </div>
      <div className={styles.tile}>
        <PhotoPlaceholder iconSize={20} style={{ height: "100%" }} />
        <Caption text={captions[2]} />
        <Button variant="secondary" iconLeft="photo_library" className={styles.morePhotos}>
          +{photoCount - 3} ảnh
        </Button>
      </div>
    </div>
  );
}
