import type { Metadata } from "next";
import { ServiceBookingForm } from "@/components/service-booking-form";
import { formatNaira } from "@/components/listing-card";
import { getProviders } from "@/lib/api";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Book airport transfers, drivers, chefs and personal security in Lagos.",
  alternates: { canonical: "/services" },
};

export default async function ServicesPage() {
  const result = await getProviders().catch(() => ({ items: [], total: 0 }));

  return (
    <div className="pw services-page">
      <h1 className="h1s">Services</h1>
      <p className="simb">
        Providers shown are reviewed by Lewura. Prices are starting prices, and
        a booking is a request until the provider confirms.
      </p>
      <form className="bx2" action="/services">
        <div className="svf">
          <label className="f">
            Category
            <select name="category" defaultValue="">
              <option value="">All</option>
              <option>Airport Transfers</option>
              <option>Cars &amp; Drivers</option>
              <option>Personal Security</option>
              <option>Private Chefs</option>
            </select>
            <em />
          </label>
          <label className="f">
            Service area
            <select name="area" defaultValue="">
              <option value="">All areas</option>
              <option>Lekki</option>
              <option>Victoria Island</option>
              <option>Ikeja</option>
            </select>
            <em />
          </label>
          <label className="f">
            Date
            <input name="date" type="date" />
            <em />
          </label>
          <label className="f">
            Time
            <input name="time" type="time" />
            <em />
          </label>
          <label className="f">
            Max price (₦)
            <input
              name="maxPrice"
              type="number"
              min="0"
              step="5000"
              placeholder="Any"
            />
            <em />
          </label>
        </div>
      </form>
      <p className="mut sm services-count">
        {result.items.length} provider{result.items.length === 1 ? "" : "s"}{" "}
        found
      </p>
      <div className="svr">
        {result.items.length ? (
          result.items.map((provider) => (
            <article className="bx2 prv" key={provider.id}>
              <div className="r">
                <b>{provider.name}</b>
                <span className="mut sm">{provider.categoryName}</span>
              </div>
              <span className="mut sm">{provider.areas.join(", ")}</span>
              <b>
                {provider.price === null
                  ? "Quote on request"
                  : `From ${formatNaira(provider.price)} / ${provider.unit}`}
              </b>
              <div className="rowb">
                <span
                  className={`chip ${provider.autoConfirm ? "cok" : "cwt"}`}
                >
                  {provider.autoConfirm
                    ? "Instant confirmation"
                    : "Provider accepts"}
                </span>
              </div>
              <span className="mut sm">
                Hours {provider.opens} to {provider.closes} · choose a date and
                time to check availability
              </span>
              <span className="chip cok verified-provider">
                ✓ Verified provider
              </span>
              <div>
                <ServiceBookingForm provider={provider} />
              </div>
            </article>
          ))
        ) : (
          <div className="bx2 emp">
            <b>No providers match yet</b>
            <span className="mut sm">
              Try another area, date, time or price.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
