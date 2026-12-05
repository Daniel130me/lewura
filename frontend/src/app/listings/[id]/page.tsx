"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Bath, BedDouble, CalendarDays, CheckCircle2, Heart, MapPin, ShieldCheck, Star, Users } from "lucide-react";
import { apiFetch, jsonBody } from "@/lib/api/client";
import type { ListingDetailResponse } from "@/lib/api/types";
import { FALLBACK_LISTING_IMAGE } from "@/lib/constants";
import { formatNaira } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { useWishlist } from "@/components/wishlist-provider";
import { EmptyState } from "@/components/empty-state";

export default function ListingDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { isSaved, toggle } = useWishlist();
  const [data, setData] = useState<ListingDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [adults, setAdults] = useState("2");
  const [children, setChildren] = useState("0");
  const [pets, setPets] = useState("0");
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadListing() {
      setIsLoading(true);
      try {
        const result = await apiFetch<ListingDetailResponse>("/api/listings/" + params.id);
        if (active) setData(result);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "We couldn't load this stay.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadListing();
    return () => { active = false; };
  }, [params.id]);

  async function createBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBookingError("");
    if (!user) {
      router.push("/login?next=" + encodeURIComponent("/listings/" + params.id));
      return;
    }
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setBookingError("Choose a check-out date after your check-in date.");
      return;
    }
    setIsBooking(true);
    try {
      const query = new URLSearchParams(window.location.search);
      const payload: Record<string, unknown> = {
        listingId: params.id,
        checkIn,
        checkOut,
        adults: Number(adults),
        children: Number(children),
        pets: Number(pets),
        addOnIds: [],
      };
      const agentCode = query.get("agent");
      if (agentCode) payload.agentCode = agentCode;
      const result = await apiFetch<{ code: string }>("/api/bookings", jsonBody("POST", payload));
      router.push("/trip?booking=" + encodeURIComponent(result.code));
    } catch (cause) {
      setBookingError(cause instanceof Error ? cause.message : "We couldn't create this booking.");
    } finally {
      setIsBooking(false);
    }
  }

  if (isLoading) return <div className="container page-section"><div className="skeleton skeleton--title" /><div className="skeleton skeleton--card" /></div>;
  if (error || !data) return <div className="container page-section"><EmptyState title="This stay is unavailable" description={error || "We couldn't find this listing."} action={<Link className="btn" href="/">Browse stays</Link>} /></div>;

  const listing = data.listing;
  const photos = data.photos.length ? data.photos : [FALLBACK_LISTING_IMAGE];
  const saved = isSaved(listing.id);

  return (
    <div className="container page-section listing-detail">
      <Link className="text-link" href="/"><ArrowLeft size={15} /> Back to stays</Link>
      <div className="spread" style={{ alignItems: "start", marginTop: 22 }}>
        <div>
          <span className="eyebrow">{listing.propertyType}</span>
          <h1 style={{ marginBottom: 7, fontSize: "clamp(28px,4vw,42px)" }}>{listing.title}</h1>
          <p className="row" style={{ marginBottom: 0, fontSize: 12 }}><MapPin size={15} /> {listing.city}, Lagos {listing.rating > 0 ? <><Star size={14} fill="#e5a52f" color="#e5a52f" /> {listing.rating.toFixed(1)} ({listing.reviewCount} reviews)</> : null}</p>
        </div>
        <button className="btn btn--outline" type="button" onClick={() => void toggle(listing.id)}><Heart size={16} fill={saved ? "currentColor" : "none"} /> {saved ? "Saved" : "Save stay"}</button>
      </div>

      <div className="listing-detail__gallery" style={{ marginTop: 24 }}>
        {photos.slice(0, 5).map((photo, index) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={listing.title + " photo " + (index + 1)} key={photo + index} />
        ))}
      </div>

      <div className="listing-detail__main">
        <div>
          <div className="row" style={{ flexWrap: "wrap", gap: 18 }}>
            <span className="row"><BedDouble size={17} /> {listing.bedrooms} bedrooms</span>
            <span className="row"><Bath size={17} /> {listing.bathrooms} bathrooms</span>
            <span className="row"><Users size={17} /> Up to {listing.maxGuests} guests</span>
          </div>
          <div className="detail-block">
            <span className="badge badge--green"><ShieldCheck size={13} /> Verification details</span>
            <h2 style={{ marginTop: 12 }}>What was checked</h2>
            <p>Lewura shows the checks completed for this property. Verification is not a guarantee of safety or a substitute for your own judgement.</p>
            <div className="row"><CheckCircle2 size={16} color="#12a875" /> Property verification details are available for this listing.</div>
            {listing.host?.verified ? <div className="row" style={{ marginTop: 8 }}><CheckCircle2 size={16} color="#12a875" /> Host identity check completed.</div> : null}
          </div>
          <div className="detail-block">
            <h2>About this stay</h2>
            <p>{listing.description || "The host has not added a description yet."}</p>
          </div>
          <div className="detail-block">
            <h2>Amenities</h2>
            {listing.amenities?.length ? (
              <div className="detail-amenities">{listing.amenities.map((amenity) => <span key={amenity}><CheckCircle2 size={14} /> {amenity}</span>)}</div>
            ) : <p>Amenities have not been added.</p>}
          </div>
          <div className="detail-block">
            <h2>House rules</h2>
            <p>Pets: {listing.petsAllowed ? "Allowed" : "Not allowed"} · Smoking: {listing.smokingAllowed ? "Allowed" : "Not allowed"} · Parties: {listing.partiesAllowed ? "Allowed" : "Not allowed"}</p>
            {listing.additionalRules ? <p>{listing.additionalRules}</p> : null}
            {listing.areaAddress ? <p>Address: {listing.areaAddress}</p> : <p>The full street address is shared after a confirmed paid booking.</p>}
          </div>
          <div className="detail-block">
            <h2>Guest reviews</h2>
            {data.reviews.length ? data.reviews.map((review) => (
              <div className="data-row" key={review.id}>
                <div><strong>{review.guestName}</strong><p>{review.comment}</p></div>
                <span className="row"><Star size={13} fill="#e5a52f" color="#e5a52f" /> {review.rating}</span>
              </div>
            )) : <p>No guest reviews yet.</p>}
          </div>
        </div>

        <aside className="booking-panel">
          <div className="booking-panel__price"><strong>{formatNaira(listing.pricePerNight)}</strong> <span>/ night</span></div>
          <form onSubmit={createBooking}>
            {bookingError ? <div className="form-error" role="alert" style={{ marginBottom: 12 }}>{bookingError}</div> : null}
            <div className="form-field"><label htmlFor="booking-checkin">Check-in</label><input id="booking-checkin" type="date" required min={new Date().toISOString().slice(0, 10)} value={checkIn} onChange={(event) => setCheckIn(event.target.value)} /></div>
            <div className="form-field"><label htmlFor="booking-checkout">Check-out</label><input id="booking-checkout" type="date" required min={checkIn || new Date().toISOString().slice(0, 10)} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} /></div>
            <div className="form-field"><label htmlFor="booking-adults">Adults</label><select id="booking-adults" value={adults} onChange={(event) => setAdults(event.target.value)}>{Array.from({ length: Math.min(10, listing.maxGuests) }, (_, index) => <option value={index + 1} key={index}>{index + 1}</option>)}</select></div>
            <div className="form-field"><label htmlFor="booking-children">Children</label><select id="booking-children" value={children} onChange={(event) => setChildren(event.target.value)}>{Array.from({ length: 6 }, (_, index) => <option value={index} key={index}>{index}</option>)}</select></div>
            {listing.petsAllowed ? <div className="form-field"><label htmlFor="booking-pets">Pets</label><select id="booking-pets" value={pets} onChange={(event) => setPets(event.target.value)}>{[0, 1, 2, 3].map((count) => <option value={count} key={count}>{count}</option>)}</select></div> : null}
            <button className="btn" type="submit" disabled={isBooking} style={{ width: "100%", marginTop: 8 }}>{isBooking ? "Creating booking..." : "Request to book"}</button>
            <p className="form-hint" style={{ marginTop: 12 }}>The backend calculates the final price and checks availability before a booking is created.</p>
          </form>
        </aside>
      </div>
    </div>
  );
}
