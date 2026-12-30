'use strict';
DB.combat = (() => {
  const light = Object.freeze({holdMs:315, duration:5, rest:1});
  const recovery = {slap:.5, burst:.72, spin:1.6, launch:.38, slam:.9, blast:2,
    pulse:light.holdMs/1000, focus:light.rest};
  let timers, last, carry;
  function reset() { timers = {}; last = null; carry = 0; }
  reset();
  function tick(dt) {
    // Carry the fractional tick across repeated pulses for a true 315 ms cadence.
    carry = 0;
    for (const k in timers) if ((timers[k] -= dt) < 1e-8) {
      if (k === 'pulse') carry = Math.min(0,timers[k]);
      delete timers[k];
    }
  }
  function use(id) {
    if (!(id in recovery)) return true;
    if (timers[id]) return false;
    if (!['pulse','focus','blast'].includes(id)) last = id;
    if (id !== 'focus') timers[id] = recovery[id] + (id==='pulse' ? carry : 0);
    return true;
  }
  function endFocus() { timers.focus = recovery.focus; }
  function meter() { return {last, timers:{...timers}, recovery}; }
  return {light,reset,tick,use,endFocus,meter};
})();
