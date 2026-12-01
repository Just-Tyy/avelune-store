
import Image from "next/image";

export default function BrandStatement() {
  return (
    <section className="brand-statement">
      <div className="statement-topline">
        <span className="eyebrow">THE AVELUNE PERSPECTIVE</span>
      </div>

      <div className="statement-content">

        <div className="statement-monogram-wrap">
          <span className="statement-monogram-ring" aria-hidden="true" />
          <span className="statement-monogram-orbit" aria-hidden="true" />

          <Image
            src="/logos/avelune-monogram.png"
            alt="AVELUNE monogram"
            width={573}
            height={361}
            className="statement-monogram"
          />
        </div>


        <p>
          Style is not about
          <br />
          becoming someone else.
          <br />
          It is about <em>revealing</em>
          <br />
          who you already are.
        </p>
      </div>

      <div className="statement-bottomline">
        <span>INDIVIDUALITY, WITHOUT COMPROMISE.</span>
        <span>AVELUNE — WEAR YOUR INDIVIDUALITY</span>
      </div>
    </section>
  );
}
