import Link from "next/link";
import { PrototypeIcon } from "@/components/prototype-icon";
import { type PrototypeListing, unsplashUrl } from "@/lib/prototype-content";

export function PrototypeListingCard({
  listing,
}: {
  listing: PrototypeListing;
}) {
  return (
    <article className="card rv in">
      <Link href={`/stays/${listing.id}`} aria-label={`View ${listing.title}`}>
        <div className="th listing-photo">
          <img src={unsplashUrl(listing.photoId, 640)} alt="" loading="lazy" />
          <b className="vb">
            <PrototypeIcon name="check" size={12} /> Verified property
          </b>
          <span className="hb" aria-hidden="true">
            <PrototypeIcon name="heart" size={22} />
          </span>
        </div>
        <div className="cb">
          <div className="ct2">
            <h3>{listing.title}</h3>
            <i className="rt">
              <PrototypeIcon name="star" size={12} /> {listing.rating}
            </i>
          </div>
          <p className="mut sm">
            <PrototypeIcon name="pin" size={14} /> {listing.area}, Lagos
          </p>
          <p className="sp">
            <span>
              <PrototypeIcon name="bed" size={16} /> {listing.bedrooms}
              <em> Bed</em>
            </span>
            <span>
              <PrototypeIcon name="bath" size={16} /> {listing.bathrooms}
              <em> Bathroom</em>
            </span>
            <span>
              <PrototypeIcon name="users" size={16} /> {listing.guests}
              <em> Guest</em>
            </span>
          </p>
          <div className="pr">
            <b>
              ₦{listing.price.toLocaleString("en-NG")}
              <small>/night</small>
            </b>
          </div>
        </div>
      </Link>
    </article>
  );
}
