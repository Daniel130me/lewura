import Link from "next/link";
import { HomeAreas } from "@/components/home-areas";
import { HomeListings } from "@/components/home-listings";
import { HomeSearchProvider } from "@/components/home-search-context";
import { HomeServices } from "@/components/home-services";
import { PrototypeIcon } from "@/components/prototype-icon";
import {
  PartnerSection,
  TestimonialsSection,
  VerificationSection,
} from "@/components/prototype-home-sections";
import { PrototypeEffects } from "@/components/prototype-effects";
import { PrototypeSearch } from "@/components/prototype-search";
import { PrototypeTimeline } from "@/components/prototype-timeline";
import { getListings } from "@/lib/api";
import { categories, featuredListings } from "@/lib/prototype-content";

export default async function HomePage() {
  const listingResult = await getListings("?featured=true&limit=5").catch(
    () => ({ items: [], total: 0 }),
  );

  return (
    <HomeSearchProvider>
      <PrototypeEffects />
      <section className="hero">
        <div className="hbg" aria-hidden="true">
          <img
            src="https://images.unsplash.com/photo-1618828665011-0abd973f7bb8?auto=format&fit=crop&w=1600&q=70"
            alt=""
          />
          <i />
          <i />
        </div>
        <h1>
          More than a place to stay.
          <br />
          <span>Your whole trip, taken care of.</span>
        </h1>
        <p className="sub">
          Discover verified stays and book trusted services for your time in
          Lagos — all in one place.
        </p>
        <PrototypeSearch />
        <ul className="ts">
          <li>
            <span className="ii">
              <PrototypeIcon name="shield" size={18} />
            </span>{" "}
            Every listing shows what was checked
          </li>
          <li>
            <span className="ii">▣</span> Total price shown before you pay
          </li>
          <li>
            <span className="ii">
              <PrototypeIcon name="chat" size={18} />
            </span>{" "}
            Support hours published before launch
          </li>
        </ul>
      </section>

      <div className="mq" aria-label="Categories">
        <div className="mt">
          {[...categories, ...categories].map((category, index) => (
            <Link
              className="ct"
              href={category.href}
              key={`${category.title}-${index}`}
            >
              <b>
                <PrototypeIcon name={category.icon} size={24} />
              </b>
              <span>
                <strong>{category.title}</strong>
                <small>{category.copy}</small>
              </span>
            </Link>
          ))}
        </div>
      </div>

      <HomeListings
        backendListings={listingResult.items}
        fallbackListings={featuredListings}
      />
      <HomeServices />
      <PrototypeTimeline />

      <HomeAreas />
      <PartnerSection />
      <TestimonialsSection />
      <VerificationSection />
    </HomeSearchProvider>
  );
}
