'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SearchBar from '@/components/search-bar';
import StayCardView, { type StayCard } from '@/components/stay-card';
import { api, ApiError } from '@/lib/api';
import { CATEGORY_TILES, SERVICES_BAND, HERO_IMAGE } from '@/lib/constants';
import { firstNameOf } from '@/lib/format';
import { useSession } from '@/lib/session';

/**
 * Home — prototype structure: hero with Stays/Services tabs, search bar,
 * category tiles, featured stays, services band, how-it-works. The greeting
 * matches the prototype flow_1 ("Hello {name} 👋") once signed in.
 */
export default function HomePage() {
  const { user } = useSession();
  const [stays, setStays] = useState<StayCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api<{ items: StayCard[] }>('/listings?type=STAY&featured=1&limit=5&sort=rating')
      .then((res) => alive && setStays(res.items))
      .catch((err: unknown) => {
        if (!alive) return;
        setError(err instanceof ApiError ? err.message : 'Could not load stays');
        setStays([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hbg">
          <img src={HERO_IMAGE} alt="" />
          <i />
          <i />
        </div>
        {user && (
          <p className="greet">
            Hello {firstNameOf(user)} 👋 <span>— what are you booking today?</span>
          </p>
        )}
        <h1>
          More than a place to stay.
          <br />
          <span>Your whole trip, taken care of.</span>
        </h1>
        <p className="sub">
          Discover verified stays and book trusted services for your time in Lagos — all in one place.
        </p>
        <div className="swt">
          <button className="on" data-sw="s">Stays</button>
          <button data-sw="v" onClick={() => (window.location.href = '/services')}>Services</button>
        </div>
        <SearchBar mode="stays" />
        <div className="trust">
          <span>✓ Every listing shows what was checked</span>
          <span>🧾 Total price shown before you pay</span>
          <span>🔒 Support hours published before launch</span>
        </div>
      </section>

      <section className="cats w">
        <div className="ct1">
          {CATEGORY_TILES.map((c) => (
            <Link className="cat" href={c.href} key={c.title}>
              <em>{c.emoji}</em>
              <b>{c.title}</b>
              <span className="mut sm">{c.sub}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="w" id="stays">
        <div className="sh">
          <div>
            <h2 id="fh">Featured stays</h2>
            <p className="mut">Thoughtfully selected spaces for your next visit</p>
          </div>
        </div>
        {error && <p className="mut">{error}</p>}
        <div className="gr" id="fg">
          {(stays ?? []).map((s, i) => (
            <StayCardView key={s.id} stay={s} index={i} />
          ))}
        </div>
      </section>

      <div className="band" id="services">
        <section className="w sw">
          <div>
            <h2>Make your trip easier</h2>
            <p className="mut" style={{ margin: '10px 0 22px' }}>
              Book trusted services alongside your stay.
            </p>
            <Link className="btn" href="/services">
              Browse services →
            </Link>
          </div>
          <div className="s4">
            {SERVICES_BAND.map((s) => (
              <Link className="s4c" href={`/services?cat=${s.cat}`} key={s.title}>
                <em>{s.emoji}</em>
                <b>{s.title}</b>
                <span className="mut sm">{s.sub}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="w" id="how">
        <div className="sh">
          <div>
            <h2>Your trip, made simple.</h2>
            <p className="mut">
              Book your stay, add the services you need, and manage everything in one place.
            </p>
          </div>
          <Link className="btn" href="/#stays">Start planning</Link>
        </div>
        <div className="st rv">
          <div>
            <b>1</b>
            <h3>Find your stay</h3>
            <p className="mut">Search by location, dates, guests and budget.</p>
          </div>
          <div>
            <b>2</b>
            <h3>Make it yours</h3>
            <p className="mut">Add airport pickup, transport and other available services.</p>
          </div>
          <div>
            <b>3</b>
            <h3>Travel with confidence</h3>
            <p className="mut">Keep your booking details and support information together.</p>
          </div>
        </div>
      </section>
    </>
  );
}
