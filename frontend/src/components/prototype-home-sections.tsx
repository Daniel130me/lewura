import Link from "next/link";
import { PrototypeIcon } from "@/components/prototype-icon";
import { unsplashUrl } from "@/lib/prototype-content";

const benefits = [
  [
    "users",
    "Reach guests who need you",
    "Connect with travellers and local guests searching for accommodation and reliable services in Lagos.",
  ],
  [
    "shield",
    "Build credibility through verification",
    "Give guests greater confidence by completing the checks relevant to your property, business or service.",
  ],
  [
    "calendar",
    "Manage your bookings with clarity",
    "Keep your offers, booking requests and schedules organised through your provider dashboard.",
  ],
  [
    "sparkles",
    "Grow beyond a single service",
    "Make your property or service part of a more complete guest experience, from arrival to checkout.",
  ],
] as const;

export function PartnerSection() {
  return (
    <div className="pv">
      <section className="w">
        <div className="pvg rv in">
          <div>
            <span className="eyb">PARTNER WITH LEWURA</span>
            <h2>
              Turn what you offer into someone&apos;s next great experience.
            </h2>
            <p>
              Whether you manage beautiful apartments, provide airport
              transfers, offer personal security or deliver exceptional
              concierge services, Lewura helps you connect with guests looking
              for trusted providers.
            </p>
            <p className="tg">
              Your service. More visibility. A better-connected guest
              experience.
            </p>
            <div className="cta2">
              <Link className="btn gold" href="/host">
                Become a Provider
              </Link>
              <Link className="btn line" href="/#how">
                Explore How It Works
              </Link>
            </div>
            <div className="pvb">
              {benefits.map(([icon, title, copy]) => (
                <div key={title}>
                  <PrototypeIcon name={icon} size={22} />
                  <b>{title}</b>
                  <span>{copy}</span>
                </div>
              ))}
            </div>
            <div className="pvw">
              <span>Property hosts and managers</span>
              <span>Airport transfer and car rental providers</span>
              <span>Personal security providers</span>
              <span>Private chefs, housekeeping and concierge businesses</span>
            </div>
          </div>
          <div className="pvi">
            <div className="pvp">
              <img
                src={unsplashUrl("1692736933760-8a8a9b8c1b6f", 1000)}
                alt=""
                loading="lazy"
              />
            </div>
            <div className="pvf pvf-one">
              <PrototypeIcon name="check" />
              <span>
                Verified property<small>Checks completed</small>
              </span>
            </div>
            <div className="pvf pvf-two">
              <PrototypeIcon name="car" />
              <span>
                Airport transfer<small>Instant confirmation</small>
              </span>
            </div>
            <div className="pvf pvf-three">
              <PrototypeIcon name="calendar" />
              <span>
                Provider dashboard<small>Requests and schedules</small>
              </span>
            </div>
          </div>
        </div>
        <div className="pvc">
          <b>Ready to grow with Lewura?</b>
          <Link className="btn gold" href="/host">
            Become a Provider
          </Link>
        </div>
      </section>
    </div>
  );
}

const testimonials = [
  {
    title: "Confidence and convenience",
    quote:
      "I booked from London and saw the total before I paid. My airport pickup was waiting when I landed, and everything was in one place.",
    name: "Adaeze O.",
    tag: "Guest · London",
    initial: "A",
  },
  {
    title: "Visibility and booking management",
    quote:
      "Enquiries now come in with dates, guest numbers and instructions already filled in, so there is far less back and forth.",
    name: "Tunde A.",
    tag: "Property host · Lekki",
    initial: "T",
  },
  {
    title: "Connecting with travellers",
    quote:
      "Guests share their flight details and pickup time upfront. It makes coordinating transfers so much simpler.",
    name: "Emeka N.",
    tag: "Airport transfer provider · Ikeja",
    initial: "E",
  },
] as const;

export function TestimonialsSection() {
  return (
    <section className="w">
      <div className="sh">
        <div>
          <span className="eyb experience-label">THE LEWURA EXPERIENCE</span>
          <h2 className="experience-title">
            Good stays start with peace of mind.
          </h2>
          <p className="mut experience-copy">
            Booking a place to stay should feel exciting, not uncertain.
            We&apos;re building Lewura to make finding trusted accommodation and
            arranging the details around your trip simpler.
          </p>
        </div>
      </div>
      <p className="experience-line">
        Real experiences. Greater confidence. Better-connected stays.
      </p>
      <div className="tg3 rv in">
        {testimonials.map((item) => (
          <div className="tq" key={item.name}>
            <h3>{item.title}</h3>
            <blockquote>“{item.quote}”</blockquote>
            <div className="who">
              <span className="av">{item.initial}</span>
              <span>
                <b>{item.name}</b>
                <br />
                <small className="mut">{item.tag}</small>
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function VerificationSection() {
  return (
    <section className="w">
      <div className="sh">
        <div>
          <h2>What “verified” means here</h2>
          <p className="mut">
            We list what was checked, and what isn&apos;t guaranteed.
          </p>
        </div>
      </div>
      <div className="a3 rv in">
        <div className="tcd">
          <h3>Verified property</h3>
          <ul>
            <li>Ownership or authority evidence reviewed</li>
            <li>Walkthrough and location validated</li>
          </ul>
        </div>
        <div className="tcd">
          <h3>Verified host or provider</h3>
          <ul>
            <li>Identity or business checks passed</li>
            <li>Does not verify every other listing</li>
          </ul>
        </div>
        <div className="tcd">
          <h3>Payments and support</h3>
          <ul>
            <li>Pay through Lewura, never off-platform</li>
            <li>Support hours published before launch</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
