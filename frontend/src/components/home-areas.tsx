"use client";

import { useHomeSearch } from "@/components/home-search-context";
import { areas, unsplashUrl } from "@/lib/prototype-content";

export function HomeAreas() {
  const search = useHomeSearch();

  return (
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
      <div className="a3 rv">
        {areas.map((area) => (
          <button
            className={`ac ${area.hue}`}
            key={area.title}
            onClick={() => {
              search.submitSearch({
                mode: "stays",
                location: area.title,
                checkIn: null,
                checkOut: null,
                guests: { adults: 2, children: 0, pets: 0 },
              });
              document
                .getElementById("stays")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
            type="button"
          >
            <img src={unsplashUrl(area.photoId, 800)} alt="" loading="lazy" />
            <b>{area.title}</b>
            <span className="sm">{area.copy} View stays →</span>
          </button>
        ))}
      </div>
    </section>
  );
}
