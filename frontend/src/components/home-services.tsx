"use client";

import Link from "next/link";
import { useHomeSearch } from "@/components/home-search-context";
import { services, unsplashUrl } from "@/lib/prototype-content";

export function HomeServices() {
  const search = useHomeSearch();
  const query = search.mode === "services" ? search.location.trim() : "";
  const visibleServices = query
    ? services.filter((service) =>
        service.title.toLowerCase().includes(query.toLowerCase()),
      )
    : services;

  return (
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
          {visibleServices.length ? (
            visibleServices.map((service) => (
              <Link className="card rv" href="/services" key={service.title}>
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
            ))
          ) : (
            <p className="mut">No services match yet. Try another search.</p>
          )}
        </div>
      </section>
    </div>
  );
}
