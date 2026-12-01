
import Image from "next/image";
import Link from "next/link";

export default function Hero() {
  return (
    <section className="hero">
      <div className="hero-image">
        <Image
          src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=2400&q=90"
          alt="Editorial fashion portrait in a dramatic contemporary setting"
          fill
          priority
          sizes="100vw"
          className="hero-photograph"
        />

        <div className="hero-image-shade" />

        <div className="hero-content">
          <span className="hero-kicker">
            CONTEMPORARY EXPRESSION · AVELUNE
          </span>

          <h1>
            Not made
            <br />
            to <em>follow.</em>
          </h1>

          <p>
            A considered expression of individuality.
            <br />
            Discover a different perspective on personal style.
          </p>

          <Link href="/shop" className="hero-button">
            <span>DISCOVER THE COLLECTION</span>
            <span className="hero-button-icon">↗</span>
          </Link>
        </div>

        <div className="hero-bottom-note">
          <span>WEAR YOUR INDIVIDUALITY</span>
        </div>

        <span className="hero-side-note" aria-hidden="true">
          THE ART OF BEING DISTINCT
        </span>
      </div>
    </section>
  );
}
