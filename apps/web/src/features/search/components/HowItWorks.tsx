import styles from "./HowItWorks.module.css";

const STEPS = [
  {
    title: "Mô tả phòng bạn cần",
    text: "Viết như đang nhắn tin: giá, khu vực, tiện nghi bạn muốn.",
  },
  {
    title: "Đặt nơi đi học, đi làm",
    text: "Homie tính thời gian di chuyển từ mỗi phòng đến đó.",
  },
  {
    title: "Xem điểm và chọn phòng",
    text: "Mỗi phòng có điểm phù hợp kèm lý do ngắn để bạn so sánh nhanh.",
  },
] as const;

export function HowItWorks() {
  return (
    <section className={styles.section}>
      <div className={`wrap ${styles.inner}`}>
        <h2 className={`text-h2 ${styles.title}`}>Cách Homie hoạt động</h2>
        <ol className={styles.steps}>
          {STEPS.map((step, index) => (
            <li key={step.title} className={styles.step}>
              <span className={styles.num} aria-hidden="true">
                {index + 1}
              </span>
              <div className={styles.copy}>
                <h3 className="text-h3">{step.title}</h3>
                <p className={`text-small muted ${styles.text}`}>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
