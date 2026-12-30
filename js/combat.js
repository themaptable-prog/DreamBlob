'use strict';

DB.combat = (() => {
  const recovery = {slap:.5, burst:.72, spin:1.6, launch:.38, slam:.9, blast:2, pulse:.29, focus:1.35};
  const cost = {pulse:12, blast:40, focus:10};
  let charge, delay, exhausted, timers, last;
  function reset() {
    charge = 100;
    delay = 0;
    exhausted = false;
    timers = {};
    last = null;
  }
  reset();
  function tick(dt) {
    for (const k in timers) if ((timers[k] -= dt) <= 0) delete timers[k];
    delay -= dt;
    if (delay <= 0) charge = Math.min(100, charge + 26 * dt);
    if (charge >= 40) exhausted = false;
  }
  function drain(n) {
    charge = Math.max(0, charge - n);
    delay = .68;
    if (charge < cost.pulse) exhausted = true;
  }
  function use(id) {
    if (!(id in recovery)) return true;
    if (timers[id]) return false;
    if (cost[id]) {
      if (exhausted || charge < (id === 'focus' ? 32 : cost[id])) return false;
      drain(cost[id]);
    } else last = id;
    if (id !== 'focus') timers[id] = recovery[id];
    return true;
  }
  function endFocus() { timers.focus = recovery.focus; }
  function meter() {
    return { charge, exhausted, last, timers:{...timers}, recovery };
  }
  return {reset, tick, use, drain, endFocus, meter, get empty() { return charge <= 0; }};
})();
