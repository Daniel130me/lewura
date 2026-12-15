import Link from "next/link";
import { PrototypeIcon } from "@/components/prototype-icon";
import { type PrototypeListing, unsplashUrl } from "@/lib/prototype-content";

const galleryPhotos = [
  "1682184805271-11671b7ecf4c",
  "1694057545160-e4b0deffe34a",
  "1692736933760-8a8a9b8c1b6f",
  "1638454668466-e8dbd5462f20",
  "1741764014072-68953e93cd48",
  "1587500892601-9d1ebfaa05be",
  "1738168246881-40f35f8aba0a",
  "1757924461488-ef9ad0670978",
] as const;

export function PrototypeStayDetail({
  listing,
}: {
  listing: PrototypeListing;
}) {
  const photos = Array.from(
    { length: 5 },
    (_, index) =>
      galleryPhotos[(listing.id + index * 2) % galleryPhotos.length],
  );

  return (
    <div className="pw prototype-stay-detail">
      <p className="mut sm bc">
        <Link href="/">Home</Link> / <Link href="/stays">Stays</Link> /{" "}
        <Link href={`/stays?city=${encodeURIComponent(listing.area)}`}>
          {listing.area}
        </Link>{" "}
        / {listing.title}
      </p>
      <div className="sh2">
        <div className="tt">
          <h1 className="h1s">{listing.title}</h1>
          <p className="mut">
            <PrototypeIcon name="pin" size={15} /> {listing.area}, Lagos,
            Nigeria
          </p>
          <p className="sm">
            <PrototypeIcon name="star" size={14} /> <b>{listing.rating}</b>{" "}
            <span className="mut">
              ({listing.reviews} verified-stay reviews) · {listing.bedrooms}{" "}
              bedrooms · {listing.guests} guests
            </span>
          </p>
          <div className="tv">
            <span className="chip cok">
              <PrototypeIcon name="check" size={12} /> Verified property
            </span>
            <a className="lnk sm" href="#verification">
              What was checked
            </a>
          </div>
        </div>
        <div className="tact">
          <button className="btn ghost" type="button">
            Share
          </button>
          <button className="btn ghost" type="button">
            <PrototypeIcon name="heart" size={16} /> Save
          </button>
        </div>
      </div>

      <div className="gal">
        {photos.map((photo, index) => (
          <div className="th" key={`${photo}-${index}`}>
            <img
              src={unsplashUrl(photo, index ? 600 : 1100)}
              alt={`${listing.title} photo ${index + 1}`}
            />
            {index === 0 ? (
              <span className="wvc">
                <span className="pb">▷</span>
                <span>
                  <b>See the property walkthrough</b>
                  <br />
                  <small>Explore the space before you book.</small>
                </span>
              </span>
            ) : null}
            {index === 4 ? (
              <span className="btn ghost vall">View all photos · 12</span>
            ) : null}
          </div>
        ))}
      </div>

      <div className="pc">
        <div>
          <section className="sec">
            <h2>Everything you need to know at a glance</h2>
            <div className="hl">
              <div>
                <PrototypeIcon name="bed" />
                {listing.bedrooms} bedrooms
              </div>
              <div>
                <PrototypeIcon name="users" />
                Up to {listing.guests} guests
              </div>
              <div>
                <PrototypeIcon name="bath" />
                {listing.bathrooms} bathrooms
              </div>
              <div>Wi-Fi available</div>
              <div>Parking available</div>
              <div>Power backup</div>
            </div>
            <p className="mut sm">
              Have a specific requirement?{" "}
              <Link className="lnk" href="/login">
                Message the host before booking.
              </Link>
            </p>
          </section>
          <section className="sec">
            <h2>A space to settle in and feel at home.</h2>
            <p className="mut">
              Enjoy a thoughtfully furnished apartment in {listing.area}, with
              comfortable living spaces and room to unwind after a busy day in
              Lagos.
            </p>
            <button className="lnk" type="button">
              Read full description
            </button>
          </section>
          <section className="sec">
            <h2>What this property offers</h2>
            <div className="am">
              <div>
                <b>Essentials</b>
                <ul className="amg">
                  <li>Wi-Fi</li>
                  <li>Air conditioning</li>
                  <li>Fresh linens</li>
                </ul>
              </div>
              <div>
                <b>Kitchen</b>
                <ul className="amg">
                  <li>Refrigerator</li>
                  <li>Cooker</li>
                  <li>Kitchenware</li>
                </ul>
              </div>
              <div>
                <b>Comfort</b>
                <ul className="amg">
                  <li>Workspace</li>
                  <li>Living room</li>
                  <li>Balcony</li>
                </ul>
              </div>
            </div>
            <button className="btn ghost amenities-button" type="button">
              Show all amenities
            </button>
          </section>
          <section className="sec">
            <h2>Before you book</h2>
            <ul className="mut detail-rules">
              <li>Check-in from 2:00 pm</li>
              <li>Check-out by 11:00 am</li>
              <li>No parties or smoking</li>
              <li>Cancellation terms are shown before payment</li>
            </ul>
          </section>
        </div>
        <aside className="bk">
          <h3 className="bkh">Your stay starts here.</h3>
          <div>
            <b className="reservation-price">
              ₦{listing.price.toLocaleString("en-NG")}
            </b>{" "}
            <span className="mut">/ night</span>
          </div>
          <p className="mut sm">
            Select your dates to check availability and your total.
          </p>
          <div className="fl">
            <label>
              Check-in
              <input type="date" />
            </label>
            <label>
              Check-out
              <input type="date" />
            </label>
          </div>
          <label className="fl1">
            Guests
            <input
              type="number"
              min="1"
              max={listing.guests}
              defaultValue="2"
            />
          </label>
          <Link
            className="btn"
            href={`/login?next=${encodeURIComponent(`/stays/${listing.id}`)}`}
          >
            Check availability
          </Link>
          <p className="mut sm reservation-note">
            No payment is made until you continue to checkout.
          </p>
        </aside>
      </div>

      <section className="sec" id="verification">
        <h2>Stay close to what matters.</h2>
        <p className="mut">
          Explore the neighbourhood and plan your time in Lagos with the
          location details you need before booking.
        </p>
        <div className="map">
          <span>
            <PrototypeIcon name="pin" size={28} />
            <br />
            Approximate location · {listing.area}
            <br />
            Your exact address is shared after your booking is confirmed
          </span>
        </div>
      </section>
      <section className="sec">
        <h2>Experiences worth sharing.</h2>
        <p className="mut">
          Read feedback from guests who have completed eligible stays through
          Lewura.
        </p>
        <p className="sm">
          <PrototypeIcon name="star" size={14} /> <b>{listing.rating}</b>{" "}
          <span className="mut">· {listing.reviews} verified-stay reviews</span>
        </p>
      </section>
      <section className="sec">
        <h2>FAQ</h2>
        <p className="mut">The details, made clear.</p>
        <details open>
          <summary>What is the cancellation policy?</summary>
          <p>
            Your cancellation terms are shown before payment. Review the policy
            for this specific property before confirming your booking.
          </p>
        </details>
        <details>
          <summary>When will I receive the check-in details?</summary>
          <p>Your booking confirmation will explain the next steps.</p>
        </details>
        <details>
          <summary>How does Lewura handle payment?</summary>
          <p>
            Your checkout shows the total payable amount before you confirm.
          </p>
        </details>
      </section>
    </div>
  );
}
