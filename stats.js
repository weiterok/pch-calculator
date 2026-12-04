(function (root) {
  'use strict';

  var ENDPOINT = 'https://horjrhabbikjquxsprot.supabase.co/rest/v1/pch_events';
  var KEY = 'sb_publishable_rXECN_5mGHcjiba9gyJtJg_4evuk-ZS';
  var DEBOUNCE_MS = 1500;

  function sessionId() {
    try {
      var id = sessionStorage.getItem('pch_sid');
      if (!id) {
        id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
        sessionStorage.setItem('pch_sid', id);
      }
      return id;
    } catch (e) {
      return 'anon-' + Math.random().toString(16).slice(2, 12);
    }
  }

  var sid = sessionId();

  function send(event, props) {
    try {
      fetch(ENDPOINT, {
        method: 'POST',
        keepalive: true,
        headers: {
          'apikey': KEY,
          'Authorization': 'Bearer ' + KEY,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify({ session_id: sid, event: event, props: props || {} })
      }).catch(function () {});
    } catch (e) {}
  }

  var timer = null, lastSent = '';
  function calc(state) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var props = { amount: state.amount, payments: state.payments, free: state.free, custom: !!state.custom };
      if (state.custom) props.limit = state.limit;
      var key = JSON.stringify(props);
      if (key === lastSent) return;
      lastSent = key;
      send('calc', props);
    }, DEBOUNCE_MS);
  }

  root.PchStats = { send: send, calc: calc };
  function refHost() {
    try { return document.referrer ? new URL(document.referrer).host : ''; } catch (e) { return ''; }
  }
  send('visit', { w: root.innerWidth || 0, ref: refHost() });
})(typeof window !== 'undefined' ? window : globalThis);
