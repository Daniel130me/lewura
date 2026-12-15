import Link from "next/link";
import { PrototypeIcon } from "@/components/prototype-icon";
import {
  PartnerSection,
  TestimonialsSection,
  VerificationSection,
} from "@/components/prototype-home-sections";
import { ListingCard } from "@/components/listing-card";
import { PrototypeListingCard } from "@/components/prototype-listing-card";
import { PrototypeSearch } from "@/components/prototype-search";
import { getListings } from "@/lib/api";
import {
  additionalListings,
  areas,
  categories,
  featuredListings,
  services,
  unsplashUrl,
} from "@/lib/prototype-content";

const discoveryRows = [
  {
    title: "Available in Lekki",
    copy: "Contemporary apartments, leisure stays and easy access to popular destinations.",
    area: "Lekki",
  },
  {
    title: "Available in Victoria Island",
    copy: "Convenient stays for business, dining and city life.",
    area: "Victoria Island",
  },
  {
    title: "Available in Ikeja",
    copy: "Practical stays for business, events and mainland travel.",
    area: "Ikeja",
  },
] as const;

export default async function HomePage() {
  const listingResult = await getListings("?featured=true&limit=5").catch(
    () => ({ items: [], total: 0 }),
  );

  return (
    <>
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

      <section className="w" id="stays">
        <div className="sh">
          <div>
            <h2>Featured stays</h2>
            <p className="mut">
              Thoughtfully selected spaces for your next visit
            </p>
          </div>
        </div>
        <div className="rbar">
          <Link className="btn ghost sm2" href="/stays">
            <PrototypeIcon name="filter" size={16} /> Filters
          </Link>
          <span className="chip cok fch">
            <PrototypeIcon name="check" size={12} /> Verified properties only
          </span>
        </div>
        <div className="gr" id="fg">
          {listingResult.items.length
            ? listingResult.items.map((listing) => (
                <ListingCard listing={listing} key={listing.id} />
              ))
            : featuredListings.map((listing) => (
                <PrototypeListingCard listing={listing} key={listing.id} />
              ))}
        </div>
      </section>

      <div id="rows">
        {discoveryRows.map((row) => {
          const listings = additionalListings.filter(
            (listing) => listing.area === row.area,
          );
          return (
            <section className="w" key={row.area}>
              <div className="sh">
                <div>
                  <h2>{row.title}</h2>
                  <p className="mut">{row.copy}</p>
                </div>
                <Link
                  className="va"
                  href={`/stays?city=${encodeURIComponent(row.area)}`}
                >
                  View all
                </Link>
              </div>
              <div className="sc">
                {listings.map((listing) => (
                  <PrototypeListingCard listing={listing} key={listing.id} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <div className="band" id="services">
        <section className="w sw">
          <div>
            <h2>Make your trip easier</h2>
            <p className="mut service-intro">
              Book trusted services alongside your stay.
            </p>
            <Link className="btn" href="/services">
              Browse services →
            </Link>
          </div>
          <div className="s4">
            {services.map((service) => (
              <Link className="card rv in" href="/services" key={service.title}>
                <div className="th service-photo">
                  <img
                    src={unsplashUrl(service.photoId, 640)}
                    alt=""
                    loading="lazy"
                  />
                </div>
                <div className="cb">
                  <h3>{service.title}</h3>
                  <p className="mut sm">{service.provider}</p>
                  <span className={`chip ${service.confirmed ? "cok" : "cwt"}`}>
                    {service.status}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="w" id="how">
        <div className="hw">
          <div className="hwt">
            <h2>Your trip, made simple.</h2>
            <p className="mut">
              Book your stay, add the services you need, and manage everything
              in one place.
            </p>
            <Link className="btn" href="/#stays">
              Start planning
            </Link>
          </div>
          <div className="tl">
            <span className="tlb" />
            <span className="tlp timeline-complete" />
            <div className="tls on">
              <b>1</b>
              <div>
                <h3>Find your stay</h3>
                <p className="mut">
                  Search by location, dates, guests and budget.
                </p>
              </div>
            </div>
            <div className="tls on">
              <b>2</b>
              <div>
                <h3>Make it yours</h3>
                <p className="mut">
                  Add airport pickup, transport and other available services.
                </p>
              </div>
            </div>
            <div className="tls on">
              <b>3</b>
              <div>
                <h3>Travel with confidence</h3>
                <p className="mut">
                  Keep your booking details and support information together in
                  My Trip.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="w">
        <div className="sh">
          <div>
            <h2>Find your kind of Lagos.</h2>
            <p className="mut">
              From business trips to weekend getaways, find the right
              neighbourhood.
            </p>
          </div>
        </div>
        <div className="a3 rv in">
          {areas.map((area) => (
            <Link
              className={`ac ${area.hue}`}
              href={`/stays?city=${encodeURIComponent(area.title)}`}
              key={area.title}
            >
              <img src={unsplashUrl(area.photoId, 800)} alt="" loading="lazy" />
              <b>{area.title}</b>
              <span className="sm">{area.copy} View stays →</span>
            </Link>
          ))}
        </div>
      </section>
      <PartnerSection />
      <TestimonialsSection />
      <VerificationSection />
    </>
  );
}
