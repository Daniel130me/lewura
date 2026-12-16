"use client";

import {
  type FormEvent,
  type MouseEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { PrototypeIcon } from "@/components/prototype-icon";
import {
  type GuestSelection,
  type SearchMode,
  useHomeSearch,
} from "@/components/home-search-context";

type OpenPanel = "location" | "checkIn" | "checkOut" | "guests" | null;
type Suggestion = {
  title: string;
  copy?: string;
  icon: "pin" | "globe" | "check";
};

const DESTINATIONS: Suggestion[] = [
  {
    title: "Lekki",
    copy: "Modern stays, leisure spots, great restaurants.",
    icon: "pin",
  },
  {
    title: "Victoria Island",
    copy: "Business, dining and city life.",
    icon: "pin",
  },
  {
    title: "Ikeja",
    copy: "Convenient stays for work and events.",
    icon: "pin",
  },
  {
    title: "Anywhere in Lagos",
    copy: "Browse every stay",
    icon: "globe",
  },
];

const SERVICE_SUGGESTIONS: Suggestion[] = [
  { title: "Airport Transfers", icon: "check" },
  { title: "Cars & Drivers", icon: "check" },
  { title: "Personal Security", icon: "check" },
  { title: "Private Chefs", icon: "check" },
];

const GUEST_ROWS: Array<{
  key: keyof GuestSelection;
  label: string;
  copy: string;
  minimum: number;
  maximum: number;
}> = [
  {
    key: "adults",
    label: "Adults",
    copy: "Ages 13+",
    minimum: 1,
    maximum: 10,
  },
  {
    key: "children",
    label: "Children",
    copy: "Ages 2–12",
    minimum: 0,
    maximum: 10,
  },
  {
    key: "pets",
    label: "Pets",
    copy: "Service animals welcome",
    minimum: 0,
    maximum: 5,
  },
];

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(left: Date | null, right: Date): boolean {
  return Boolean(
    left && startOfDay(left).getTime() === startOfDay(right).getTime(),
  );
}

function formatDate(date: Date | null): string {
  return date
    ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    : "Add date";
}

function monthDays(month: Date): Array<Date | null> {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lastDay = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  return [
    ...Array.from<null>({ length: first.getDay() }).fill(null),
    ...Array.from(
      { length: lastDay },
      (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1),
    ),
  ];
}

function CalendarMonth({
  month,
  checkIn,
  checkOut,
  onSelect,
  secondary = false,
}: {
  month: Date;
  checkIn: Date | null;
  checkOut: Date | null;
  onSelect: (date: Date) => void;
  secondary?: boolean;
}) {
  const today = startOfDay(new Date());
  return (
    <div className={secondary ? "m2" : undefined}>
      <div className="mh">
        {month.toLocaleDateString("en", { month: "long", year: "numeric" })}
      </div>
      <div className="dg">
        {DAY_LABELS.map((label, index) => (
          <u key={`${label}-${index}`}>{label}</u>
        ))}
        {monthDays(month).map((date, index) =>
          date ? (
            <button
              className={`dy${sameDay(checkIn, date) || sameDay(checkOut, date) ? " sel" : ""}${checkIn && checkOut && date > checkIn && date < checkOut ? " rg" : ""}`}
              disabled={date < today}
              key={date.toISOString()}
              onClick={() => onSelect(date)}
              type="button"
            >
              {date.getDate()}
            </button>
          ) : (
            <s key={`empty-${index}`} />
          ),
        )}
      </div>
    </div>
  );
}

export function PrototypeSearch() {
  const search = useHomeSearch();
  const wrapperRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<SearchMode>("stays");
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const [location, setLocation] = useState("");
  const [checkIn, setCheckIn] = useState<Date | null>(null);
  const [checkOut, setCheckOut] = useState<Date | null>(null);
  const [guests, setGuests] = useState<GuestSelection>({
    adults: 2,
    children: 0,
    pets: 0,
  });
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );

  const servicesMode = mode === "services";
  const totalGuests = guests.adults + guests.children;
  const suggestions = useMemo(() => {
    const query = location.trim().toLowerCase();
    const source = servicesMode ? SERVICE_SUGGESTIONS : DESTINATIONS;
    return source.filter(
      (suggestion) => !query || suggestion.title.toLowerCase().includes(query),
    );
  }, [location, servicesMode]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpenPanel(null);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenPanel(null);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    if (search.submitted) return;
    setMode("stays");
    setLocation("");
    setCheckIn(null);
    setCheckOut(null);
    setGuests({ adults: 2, children: 0, pets: 0 });
  }, [search.submitted]);

  function changeMode(nextMode: SearchMode) {
    setMode(nextMode);
    setLocation("");
    setOpenPanel(null);
  }

  function open(nextPanel: Exclude<OpenPanel, null>) {
    setOpenPanel(nextPanel);
    if (nextPanel === "location") {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function selectSuggestion(suggestion: Suggestion) {
    setLocation(suggestion.title);
    setOpenPanel("checkIn");
  }

  function selectDate(date: Date) {
    if (!checkIn || checkOut || date <= checkIn) {
      setCheckIn(date);
      setCheckOut(null);
      setOpenPanel(servicesMode ? null : "checkOut");
      return;
    }
    setCheckOut(date);
    setOpenPanel("guests");
  }

  function adjustGuests(
    event: MouseEvent<HTMLButtonElement>,
    key: keyof GuestSelection,
    amount: number,
  ) {
    event.stopPropagation();
    const row = GUEST_ROWS.find((item) => item.key === key);
    if (!row) return;
    setGuests((current) => ({
      ...current,
      [key]: Math.min(
        row.maximum,
        Math.max(row.minimum, current[key] + amount),
      ),
    }));
  }

  function runSearch() {
    search.submitSearch({ mode, location, checkIn, checkOut, guests });
    setOpenPanel(null);
    document
      .getElementById(servicesMode ? "services" : "stays")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runSearch();
  }

  function renderPanel() {
    if (!openPanel) return null;
    if (openPanel === "location") {
      return (
        <div className="pn on" data-pn="loc">
          <small className="mut">
            {servicesMode ? "SERVICES" : "SUGGESTED DESTINATIONS"}
          </small>
          {suggestions.map((suggestion) => (
            <button
              className="lo"
              key={suggestion.title}
              onClick={() => selectSuggestion(suggestion)}
              type="button"
            >
              <b>
                <PrototypeIcon name={suggestion.icon} size={20} />
              </b>
              <span>
                <strong>{suggestion.title}</strong>
                {suggestion.copy ? (
                  <>
                    <br />
                    <small className="mut">{suggestion.copy}</small>
                  </>
                ) : null}
              </span>
            </button>
          ))}
        </div>
      );
    }
    if (openPanel === "guests") {
      return (
        <div className="pn on" data-pn="g">
          {GUEST_ROWS.map((row) => (
            <div className="gr2" key={row.key}>
              <div>
                <b>{row.label}</b>
                <br />
                <small className="mut">{row.copy}</small>
              </div>
              <div>
                <button
                  disabled={guests[row.key] <= row.minimum}
                  onClick={(event) => adjustGuests(event, row.key, -1)}
                  type="button"
                  aria-label={`Remove one ${row.label.toLowerCase()}`}
                >
                  −
                </button>
                <b>{guests[row.key]}</b>
                <button
                  disabled={guests[row.key] >= row.maximum}
                  onClick={(event) => adjustGuests(event, row.key, 1)}
                  type="button"
                  aria-label={`Add one ${row.label.toLowerCase()}`}
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
      );
    }

    const nextMonth = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + 1,
      1,
    );
    return (
      <div className="pn on" data-pn={openPanel === "checkIn" ? "ci" : "co"}>
        <div className="cmn">
          <button
            aria-label="Previous month"
            onClick={() =>
              setVisibleMonth(
                (current) =>
                  new Date(current.getFullYear(), current.getMonth() - 1, 1),
              )
            }
            type="button"
          >
            ‹
          </button>
          <button
            aria-label="Next month"
            onClick={() =>
              setVisibleMonth(
                (current) =>
                  new Date(current.getFullYear(), current.getMonth() + 1, 1),
              )
            }
            type="button"
          >
            ›
          </button>
        </div>
        <div className="cals">
          <CalendarMonth
            month={visibleMonth}
            checkIn={checkIn}
            checkOut={checkOut}
            onSelect={selectDate}
          />
          <CalendarMonth
            month={nextMonth}
            checkIn={checkIn}
            checkOut={checkOut}
            onSelect={selectDate}
            secondary
          />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="swt" role="tablist" aria-label="Search type">
        <button
          className={servicesMode ? "" : "on"}
          type="button"
          role="tab"
          aria-selected={!servicesMode}
          onClick={() => changeMode("stays")}
        >
          Stays
        </button>
        <button
          className={servicesMode ? "on" : ""}
          type="button"
          role="tab"
          aria-selected={servicesMode}
          onClick={() => changeMode("services")}
        >
          Services
        </button>
      </div>
      <form className="sbw" onSubmit={submit} ref={wrapperRef}>
        <div className={`sb${openPanel ? " open" : ""}`}>
          <div
            className={`sg${openPanel === "location" ? " on" : ""}`}
            onClick={() => open("location")}
          >
            <label htmlFor="home-location">
              {servicesMode ? "Service" : "Where"}
            </label>
            <input
              id="home-location"
              placeholder={
                servicesMode
                  ? "Airport transfer, chef, driver..."
                  : "Lekki, Victoria Island, Ikeja..."
              }
              autoComplete="off"
              onChange={(event) => {
                setLocation(event.target.value);
                setOpenPanel("location");
              }}
              onFocus={() => setOpenPanel("location")}
              ref={inputRef}
              value={location}
            />
          </div>
          {openPanel === "location" ? renderPanel() : null}

          <button
            className={`sg${openPanel === "checkIn" ? " on" : ""}${checkIn ? " v" : ""}`}
            onClick={() => open("checkIn")}
            type="button"
          >
            <label>{servicesMode ? "Date" : "Check-in"}</label>
            <span>{formatDate(checkIn)}</span>
          </button>
          {openPanel === "checkIn" ? renderPanel() : null}

          {!servicesMode ? (
            <>
              <button
                className={`sg${openPanel === "checkOut" ? " on" : ""}${checkOut ? " v" : ""}`}
                onClick={() => open("checkOut")}
                type="button"
              >
                <label>Check-out</label>
                <span>{formatDate(checkOut)}</span>
              </button>
              {openPanel === "checkOut" ? renderPanel() : null}
              <button
                className={`sg${openPanel === "guests" ? " on" : ""} v`}
                onClick={() => open("guests")}
                type="button"
              >
                <label>Guests</label>
                <span>
                  {totalGuests} {totalGuests === 1 ? "guest" : "guests"}
                  {guests.pets
                    ? ` · ${guests.pets} ${guests.pets === 1 ? "pet" : "pets"}`
                    : ""}
                </span>
              </button>
              {openPanel === "guests" ? renderPanel() : null}
            </>
          ) : null}
          <button className="go" type="submit">
            <PrototypeIcon name="search" size={18} /> Search
          </button>
        </div>
      </form>
    </>
  );
}
