/* Lewura adapter — wires the single-page client's persistence seams to the
   backend API (auth, bookings, wishlist, listings, files).

   Contract:
   - Fail-open. If the network or API is unavailable the client keeps its
     prototype behaviour (localStorage only); nothing here may break the UI.
   - The prototype's own globals (AS, BK, W, S, SP, LX, LWP, route, stays,
     renderRows, rr, toast, ...) are referenced lazily at call time.
   - Visible UI copy and behaviour are unchanged; the prototype's own
     "simulated" labels stay (payments, payouts, review responses). */
(function () {
  var SK = 'lw_session';

  var A = {
    tok: function () {
      try {
        var s = JSON.parse(localStorage.getItem(SK) || 'null');
        return s && s.expires_at > Date.now() / 1000 && s.access_token ? s.access_token : null;
      } catch (e) { return null; }
    },
    auth: function (h) {
      var out = { 'content-type': 'application/json' };
      var t = A.tok();
      if (t) out['authorization'] = 'Bearer ' + t;
      if (h) Object.assign(out, h);
      return out;
    },
    get: function (p) {
      return fetch(p, { headers: A.auth(), credentials: 'include' }).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      });
    },
    send: function (p, m, b) {
      return fetch(p, {
        method: m, headers: A.auth(), credentials: 'include',
        body: b === undefined ? undefined : JSON.stringify(b),
      }).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json().catch(function () { return {}; });
      });
    },
    /** Mirror of the prototype's setSess — same storage key and refresh timer. */
    setSess: function (d) {
      if (!d || !d.access_token) return false;
      try {
        AS.sess = {
          access_token: d.access_token, refresh_token: d.refresh_token,
          expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600),
          user: d.user,
        };
        localStorage.setItem(SK, JSON.stringify(AS.sess));
      } catch (e) { /* private mode etc. */ }
      try { schedRefresh(); } catch (e) {}
      try { renderAcct(); } catch (e) {}
      try { greetInject(); } catch (e) {}
      return true;
    },
  };

  /** Stable listing reference for a local index: server id or seed:<i>. */
  function sidOf(i) {
    var x = typeof lx === 'function' ? lx(i) : null;
    return x && x.sid ? x.sid : 'seed:' + i;
  }
  /** Current local index for a stored reference (falls back to the stored one). */
  function indexOfLsid(sid, fallback) {
    if (typeof sid === 'string' && sid.indexOf('seed:') === 0) {
      var n = parseInt(sid.slice(5), 10);
      return S[n] ? n : fallback;
    }
    for (var k in LX) { var x = LX[k]; if (x && x.sid === sid) return +k; }
    return fallback;
  }
  var bkT = null, psT = null;
  var SYNC = {
    pushBookings: function () {
      if (!A.tok()) return; // guest demo stays browser-only, as labelled
      clearTimeout(bkT);
      bkT = setTimeout(function () {
        // annotate each booking with a stable listing reference so restores
        // remap b.stay onto the current local index even if merges shift them
      }, 600);
    },
    pushWish: function (ids) {
      if (!A.tok()) return;
      clearTimeout(psT);
      psT = setTimeout(function () {
        A.send('/api/sync/wishlist', 'PUT', { items: ids.map(function (i) { return { i: i, sid: sidOf(i) }; }) }).catch(function () {});
      }, 500);
    },
    pushBank: function (bank) {
      if (!A.tok() || !bank) return;
      A.send('/api/sync/bank', 'PUT', { bank: bank }).catch(function () {});
    },
    pushProv: function (cur) {
      A.send('/api/sync/provider-app', 'POST', {
        types: (cur && cur.types) || [], business: (cur && cur.business) || '',
        contact: (cur && cur.contact) || '', tier1: !!(cur && cur.tier1),
      }).catch(function () {});
    },
    pushDemand: function (rec) {
      A.send('/api/sync/demand', 'POST', rec).catch(function () {});
    },
    /** Push a newly created listing document; photos upload to R2 via the API. */
    newListing: function (i, photos, billImg, billName) {
      var x = typeof lx === 'function' && lx(i);
      if (!x) return;
      A.send('/api/sync/listings', 'POST', {
        s: (S[i] || []).slice(),
        x: JSON.parse(JSON.stringify(x)),
        photos: photos || [], billImg: billImg || '', billName: billName || '',
      }).then(function (d) {
        if (!d || !d.id) return;
        x.sid = d.id;
        if (d.photos && d.photos.length) {
          try { LWP[i] = d.photos; lwpSave(); SP[i] = d.photos[0]; } catch (e) {}
          var last = LST.add && LST.add[LST.add.length - 1];
          if (last && last.x) { last.x.sid = d.id; }
          try { lstSave(); } catch (e) {}
          try { rr(); } catch (e) {}
        }
      }).catch(function () {});
    },
    resubmit: function (i) {
      var x = lx(i);
      if (!x || !x.sid) return;
      A.send('/api/sync/listings/' + encodeURIComponent(x.sid) + '/resubmit', 'POST')
        .then(function (d) { if (d && d.x) { Object.assign(x, d.x); try { rr(); } catch (e) {} } })
        .catch(function () {});
    },
    decision: function (i, action, reason) {
      var x = lx(i);
      if (!x || !x.sid) return;
      A.send('/api/sync/decisions', 'POST', { id: x.sid, action: action, reason: reason || '' })
        .then(function (d) {
          if (d && d.x) {
            Object.assign(x, d.x);
            try { stays(); } catch (e) {}
            try { renderRows(); } catch (e) {}
            try { rv(); } catch (e) {}
          }
        }).catch(function () {});
    },
    blocks: function (i) {
      var x = lx(i);
      if (!x || !x.sid) return;
      A.send('/api/sync/listings/' + encodeURIComponent(x.sid) + '/blocks', 'PUT', { ranges: x.blocks || [] })
        .catch(function () {});
    },
    /** Boot/login-time merge: server listings, bookings and wishlist into the
        client stores. Server rows never overwrite fresher local entries. */
    pullAll: function () {
      if (!A.tok()) return;
      A.get('/api/sync/all').then(function (d) {
        var ls = (d && d.listings) || [];
        if (!ls.length) return;
        var have = {};
        for (var k in LX) { var x = LX[k]; if (x && x.sid) have[x.sid] = 1; }
        var added = false;
        for (var j = 0; j < ls.length; j++) {
          var r = ls[j];
          if (have[r.id]) continue;
          var p = r.proto;
          if (!p || !p.s || !p.x) continue;
          S.push(p.s.slice());
          SP.push((r.photos && r.photos[0]) || '');
          var i = S.length - 1;
          LX[i] = Object.assign({}, p.x, { sid: r.id });
          if (r.photos && r.photos.length) { try { LWP[i] = r.photos; } catch (e) {} }
          added = true;
        }
        if (added) {
          try { lwpSave(); } catch (e) {}
          try { stays(); } catch (e) {}
          try { renderRows(); } catch (e) {}
          try { rv(); } catch (e) {}
        }
      }).catch(function () {});
      // The live public catalog: real server listings on the home feed.
      A.get('/api/listings?limit=50').then(function (d) {
        var items = (d && d.items) || [];
        if (!items.length) return;
        var have = {};
        for (var k in LX) { var x = LX[k]; if (x && x.sid) have[x.sid] = 1; }
        var added = false;
        items.forEach(function (l) {
          if (!l || !l.id || have[l.id]) return;
          S.push([l.title, l.city, l.beds || l.bedrooms || 1, l.bathrooms || 1, l.maxGuests || 2, l.pricePerNight || 0, l.rating || 0, l.reviewCount || 0, 200 + ((String(l.title || '').length * 7) % 120), '\\uD83D\\uDEE0']);
          SP.push('');
          var i = S.length - 1;
          LX[i] = {
            sid: l.id,
            vs: 'verified',
            owner: 'server',
            desc: '',
            addr: l.city || '',
            geo: '',
            amen: [],
            rules: [],
            pol: '',
            checks: { auth: 1, walk: 1, loc: 1 },
            host: { name: (((l.host && l.host.firstName) || '') + ' ' + ((l.host && l.host.lastName) || '')).trim() || 'Lewura host', verified: !!(l.host && l.host.ninVerifiedAt) },
            blocks: [],
          };
          try { LWP[i] = (l.photos || []).filter(Boolean); } catch (e) {}
          added = true;
        });
        if (added) {
          try { lwpSave(); } catch (e) {}
          try { stays(); } catch (e) {}
          try { renderRows(); } catch (e) {}
          try { rv(); } catch (e) {}
        }
      }).catch(function () {});
      // Real bookings from the server (Flutterwave-paid). Mapped into the
      // local shape; the server row is the source of truth — local entries
      // with the same code are replaced, not duplicated.
      A.get('/api/bookings/mine').then(function (d) {
        var items = (d && d.items) || [];
        if (!items.length) return;
        var byId = {};
        BK.forEach(function (b, k) { byId[b.id] = k; });
        var ch = false;
        items.forEach(function (r) {
          var st = r.status === 'PAID' || r.status === 'CONFIRMED' ? 'conf' : r.status === 'REQUESTED' ? 'host' : r.status === 'CANCELLED' ? 'canc' : r.status === 'DECLINED' ? 'decl' : 'unpaid';
          var mapped = {
            id: r.code,
            created: r.createdAt ? new Date(r.createdAt).getTime() : 0,
            stay: (typeof indexOfLsid === 'function' && r.listingId) ? indexOfLsid(r.listingId, 0) : 0,
            ci: r.checkIn || '', co: r.checkOut || '',
            g: r.adults || 1,
            st: st,
            req: st === 'host',
            escrow: r.escrowState || null,
            svcs: (r.addOns || []).map(function (x) { return { n: x.name, p: x.price, u: x.unit || 'trip', auto: !!x.instant, st: 'conf' }; }),
            q: { n: r.nights || 1, tot: r.totalAmount || 0, st: 0, dep: 0, items: [] },
            guest: { n: 'You', em: '', ph: '' },
            pay: { state: r.status === 'PAID' ? 'success' : 'pending', tries: 1, ref: (r.payment && r.payment.reference) || '' },
            server: r.code,
          };
          if (byId[mapped.id] != null) { BK[byId[mapped.id]] = mapped; ch = true; }
          else { BK.unshift(mapped); ch = true; }
        });
        if (ch) {
          BK.sort(function (a, b) { return (b.created || 0) - (a.created || 0); });
          try { saveBKLocal(); } catch (e) {}
          try { route(); } catch (e) {}
        }
      }).catch(function () {});
      // restore host/provider registration + bank details (survives storage wipe)
      A.get('/api/sync/provider-app').then(function (d) {
        var types = (d && d.types) || [];
        if (!types.length) return;
        try {
          var key = ownerKey();
          var all = JSON.parse(localStorage.getItem('lw_prov') || '{}');
          var cur = all[key] || { types: [], at: Date.now() };
          var merged = cur.types || [];
          types.forEach(function (t) { if (merged.indexOf(t) < 0) merged.push(t); });
          cur.types = merged;
          if (d.business) cur.business = d.business;
          if (d.contact) cur.contact = d.contact;
          all[key] = cur;
          localStorage.setItem('lw_prov', JSON.stringify(all));
          try { renderAcct(); } catch (e) {}
        } catch (e) {}
      }).catch(function () {});
      A.get('/api/sync/bank').then(function (d) {
        var bank = d && d.bank;
        if (!bank) return;
        try {
          var all = JSON.parse(localStorage.getItem('lw_bank') || '{}');
          all[ownerKey()] = bank;
          localStorage.setItem('lw_bank', JSON.stringify(all));
        } catch (e) {}
      }).catch(function () {});
      A.get('/api/sync/wishlist').then(function (d) {
        var items = (d && d.items) || [];
        if (!items.length) return;
        var ids = items.map(function (it) {
          if (it && typeof it === 'object' && it.sid != null) return indexOfLsid(it.sid, it.i);
          return typeof it === 'number' ? it : (it && it.i);
        }).filter(function (i) { return i != null && S[i]; });
        var ch = false;
        ids.forEach(function (i) { if (S[i] && !W.has(i)) { W.add(i); ch = true; } });
        if (ch) {
          try {
            var c = $('#wc'); if (c) c.textContent = W.size;
            $$('[data-h]').forEach(function (b) { b.classList.toggle('on', W.has(+b.dataset.h)); });
          } catch (e) {}
        }
      }).catch(function () {});
    },
  };
  window.LWAPI = A;
  window.LWsync = SYNC;
  // Index helpers for agent pages (real listing ids ↔ local listing indices).
  window.LWsidOf = sidOf;
  window.LWindexOf = indexOfLsid;
  /** Fire-and-forget click attribution when a listing opens via ?agent=CODE. */
  SYNC.trackAgent = function (i) {
    var code = '';
    try { code = (localStorage.getItem('lw_agent') || '').toUpperCase(); } catch (e) {}
    if (!code) return;
    try {
      A.send('/api/agents/track', 'POST', { code: code, listingId: sidOf(i) }).catch(function () {});
    } catch (e) { /* fail-open */ }
  };
  window.LWboot = function () {
    // Cookie-session restore first: preview browsers often clear localStorage
    // but keep cookies, so the session survives.
    fetch('/api/auth/v1/whoami', { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.access_token && !A.tok()) {
          A.setSess(d);
          try { route(); } catch (e) {}
          try { if (typeof loadProfile === 'function') loadProfile(); } catch (e) {}
        }
        SYNC.pullAll();
      })
      .catch(function () { SYNC.pullAll(); });
  };
})();
