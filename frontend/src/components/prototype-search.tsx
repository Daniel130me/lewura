"use client";

import { useState } from "react";
import { PrototypeIcon } from "@/components/prototype-icon";

export function PrototypeSearch() {
  const [mode, setMode] = useState<"stays" | "services">("stays");
  const servicesMode = mode === "services";

  return (
    <>
      <div className="swt" role="tablist" aria-label="Search type">
        <button
          className={servicesMode ? "" : "on"}
          type="button"
          role="tab"
          aria-selected={!servicesMode}
          onClick={() => setMode("stays")}
        >
          Stays
        </button>
        <button
          className={servicesMode ? "on" : ""}
          type="button"
          role="tab"
          aria-selected={servicesMode}
          onClick={() => setMode("services")}
        >
          Services
        </button>
      </div>
      <form className="sbw" action={servicesMode ? "/services" : "/stays"}>
        <div className="sb">
          <div className="sg">
            <label htmlFor="home-location">
              {servicesMode ? "Service" : "Where"}
            </label>
            <input
              id="home-location"
              name="location"
              placeholder={
                servicesMode
                  ? "Airport transfer, chef, driver..."
                  : "Lekki, Victoria Island, Ikeja..."
              }
              autoComplete="off"
            />
          </div>
          <div className="sg">
            <label htmlFor="home-check-in">
              {servicesMode ? "Date" : "Check-in"}
            </label>
            <input
              id="home-check-in"
              name="checkIn"
              type="text"
              placeholder="Add date"
            />
          </div>
          {!servicesMode && (
            <div className="sg">
              <label htmlFor="home-check-out">Check-out</label>
              <input
                id="home-check-out"
                name="checkOut"
                type="text"
                placeholder="Add date"
              />
            </div>
          )}
          {!servicesMode && (
            <div className="sg">
              <label htmlFor="home-guests">Guests</label>
              <input
                id="home-guests"
                name="guests"
                type="text"
                placeholder="2 guests"
              />
            </div>
          )}
          <button className="go" type="submit">
            <PrototypeIcon name="search" size={18} /> Search
          </button>
        </div>
      </form>
    </>
  );
}
