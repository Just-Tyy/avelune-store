
const details = [
  {
    number: "01",
    title: "DESIGNED WITH INTENTION",
    description:
      "A considered approach to personal style, shaped by thoughtful design.",
  },
  {
    number: "02",
    title: "DEFINED BY DETAIL",
    description:
      "Distinctive expression lives in the details others might overlook.",
  },
  {
    number: "03",
    title: "MADE TO EXPRESS",
    description:
      "Your style. Your perspective. Your identity. Never someone else's.",
  },
];

export default function ServiceStrip() {
  return (
    <section className="service-section">
      <div className="service-heading">
        <div>
          <span className="eyebrow">THE AVELUNE STANDARD</span>
          <h2>
            More than
            <br />
            <em>an aesthetic.</em>
          </h2>
        </div>

      </div>

      <div className="service-grid">
        {details.map((item) => (
          <article className="service-item" key={item.number}>
            <div className="service-item-top">
              <span className="service-number">{item.number}</span>
              <span className="service-item-symbol" aria-hidden="true">
                ↗
              </span>
            </div>

            <div className="service-item-copy">
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </div>

            <span className="service-item-line" aria-hidden="true" />
          </article>
        ))}
      </div>

      <div className="service-footer-note">
        <span>AVELUNE — WEAR YOUR INDIVIDUALITY</span>
        <span>EST. IN EXPRESSION</span>
      </div>
    </section>
  );
}
