// Every fixture kind and every option that moves its price, and how a schedule row is turned into them.
// All figures are rough starting ranges, not catalog or quoted prices; the page lets the team replace each one.
(function (root) {
  'use strict';
  // key: [label, group, each low, each high, foot low, foot high, usual lumens each, usual lumens per foot]
  var KINDS = {
    downlight: ['Downlight', 'Recessed and accent', 80, 250, 0, 0, 1200],
    multi: ['Multi-head recessed', 'Recessed and accent', 250, 700, 0, 0, 3000],
    cylinder: ['Cylinder', 'Recessed and accent', 200, 500, 0, 0, 1500],
    track: ['Track head', 'Recessed and accent', 90, 250, 0, 0, 1200],
    rail: ['Track rail', 'Recessed and accent', 0, 0, 15, 40],
    troffer: ['Troffer or flat panel', 'General lighting', 90, 220, 0, 0, 4000],
    linear: ['Linear or slot', 'General lighting', 250, 800, 45, 130, 4000, 700],
    strip: ['Strip or wrap', 'General lighting', 70, 180, 18, 45, 4500, 1100],
    flush: ['Ceiling or flush mount', 'General lighting', 90, 300, 0, 0, 1800],
    highbay: ['High bay', 'General lighting', 180, 450, 0, 0, 20000],
    vapor: ['Vapor tight', 'General lighting', 110, 280, 0, 0, 5000],
    pendant: ['Decorative pendant', 'Decorative', 250, 900, 60, 180, 2000, 700],
    chandelier: ['Chandelier', 'Decorative', 600, 4000, 0, 0, 4000],
    sconce: ['Sconce', 'Decorative', 150, 500, 0, 0, 900],
    vanity: ['Vanity or bath bar', 'Decorative', 150, 450, 0, 0, 1800],
    lamp: ['Table or floor lamp', 'Decorative', 200, 800],
    fan: ['Ceiling fan with light', 'Decorative', 250, 800],
    tape: ['Tape or cove', 'Millwork and detail', 0, 0, 15, 45, 0, 400],
    neon: ['Flexible neon', 'Millwork and detail', 0, 0, 25, 70, 0, 400],
    undercab: ['Under cabinet', 'Millwork and detail', 60, 200, 40, 90, 700, 400],
    shelf: ['Lit shelving or millwork', 'Millwork and detail', 60, 220, 30, 90],
    backlight: ['Backlight tile or panel', 'Millwork and detail', 150, 500],
    step: ['Step light', 'Millwork and detail', 120, 300, 0, 0, 200],
    handrail: ['Illuminated handrail', 'Millwork and detail', 0, 0, 150, 350, 0, 300],
    exit: ['Exit sign', 'Life safety', 40, 120],
    combo: ['Exit and emergency combo', 'Life safety', 70, 180],
    emlight: ['Emergency light', 'Life safety', 45, 140],
    inverter: ['Emergency inverter', 'Life safety', 1500, 6000],
    area: ['Pole or area light', 'Exterior', 450, 1200, 0, 0, 15000],
    posttop: ['Post top', 'Exterior', 600, 1600, 0, 0, 6000],
    pole: ['Pole and base', 'Exterior', 700, 2200],
    wallpack: ['Wall pack', 'Exterior', 120, 350, 0, 0, 4000],
    flood: ['Flood', 'Exterior', 150, 500, 0, 0, 8000],
    canopy: ['Canopy or garage', 'Exterior', 180, 450, 0, 0, 6000],
    bollard: ['Bollard', 'Exterior', 400, 900, 0, 0, 1500],
    uplight: ['In-grade uplight', 'Exterior', 250, 600, 0, 0, 1500],
    path: ['Path or landscape', 'Exterior', 120, 350, 0, 0, 300],
    pool: ['Underwater', 'Exterior', 400, 1200],
    clean: ['Cleanroom or healthcare', 'Special use', 350, 900, 0, 0, 5000],
    exam: ['Exam or surgical', 'Special use', 400, 1500],
    uv: ['UV disinfection', 'Special use', 400, 1500],
    sensorx: ['Separate sensor', 'Controls', 60, 180],
    dimmer: ['Wall dimmer or switch', 'Controls', 40, 150],
    keypad: ['Keypad or scene control', 'Controls', 150, 450],
    photocell: ['Separate photocell', 'Controls', 25, 90],
    driver: ['Separate driver', 'Controls', 60, 200],
    gateway: ['Control gateway', 'Controls', 400, 1500],
    panel: ['Relay or dimming panel', 'Controls', 1500, 6000],
    other: ['Something else', 'Other', 150, 500, 30, 120]
  };
  var OUT = 'area posttop wallpack flood canopy bollard uplight path pool vapor'.split(' ');
  var GEAR = 'rail pole inverter sensorx dimmer keypad photocell driver gateway panel'.split(' '); // no light source to modify
  var SAFE = GEAR.concat('exit combo emlight'.split(' '));

  // k key, l label, g the schedule field it belongs to; pct = share of the base price, ea/ft = dollars per unit;
  // no = kinds whose base price already has it, re = words on the schedule that call for it, x = only one of these at a time
  var MODS = [
    { k: 'lm2', l: 'High output', g: 'Lumens', pct: [10, 25], no: SAFE, x: 'lm' },
    { k: 'lm3', l: 'Very high output', g: 'Lumens', pct: [30, 70], no: SAFE, x: 'lm' },
    { k: 'cctsel', l: 'Selectable color temperature', g: 'CCT', pct: [2, 8], no: SAFE, re: /(field|switch|cct|color)[- ]?select|selectable (cct|color|k)|multi-?cct/ },
    { k: 'cctx', l: 'Unusual color temperature', g: 'CCT', pct: [3, 8], no: SAFE },
    { k: 'warmdim', l: 'Warm dim', g: 'CCT', pct: [15, 35], no: SAFE, re: /warm[- ]?dim|dim[- ]?(to|2)[- ]?warm|warm[- ]?glow/ },
    { k: 'tunable', l: 'Tunable white', g: 'CCT', pct: [25, 60], no: SAFE, re: /tun(e?able)[- ]?white|dynamic white|white tun/ },
    { k: 'rgbw', l: 'Color changing', g: 'CCT', pct: [50, 120], no: SAFE, re: /\brgb|colou?r[- ]chang/ },
    { k: 'cri90', l: '90+ CRI', g: 'CRI', pct: [3, 10], no: SAFE, x: 'cri' },
    { k: 'cri95', l: '95+ CRI', g: 'CRI', pct: [8, 20], no: SAFE, x: 'cri' },
    { k: 'phase', l: 'ELV or phase dimming', g: 'Dimming', ea: [10, 40], ft: [2, 6], no: SAFE, x: 'dim', re: /\belv\b|\btriac\b|reverse phase/ },
    { k: 'dali', l: 'DALI or DMX', g: 'Dimming', ea: [30, 80], ft: [5, 15], no: SAFE, x: 'dim', re: /\bdali\b|\bdmx\b/ },
    { k: 'lutron', l: 'Lutron digital dimming', g: 'Dimming', ea: [60, 140], ft: [6, 16], no: SAFE, x: 'dim', re: /ecosystem|hi-?lume|\bldea?\d?\b/ },
    { k: 'lowdim', l: 'Dims to 1% or lower', g: 'Dimming', ea: [20, 60], ft: [3, 10], no: SAFE, re: /(?:to|<|down to)\s*(?:0?\.1|0|1)\s*%|dim[- ]to[- ](?:off|dark)/ },
    { k: 'remote', l: 'Remote driver', g: 'Driver', ea: [40, 120], ft: [5, 15], no: SAFE.concat('tape', 'neon'), re: /remote (?:mounted )?(?:driver|power|transformer)/ },
    { k: 'v347', l: '347 or 480 volt', g: 'Voltage', ea: [30, 90], ft: [4, 10], re: /\b(347|480)\s*v?\b(?!\s*(?:lm|lumen))/ },
    { k: 'optic', l: 'Special beam or wall wash', g: 'Beam', pct: [5, 15], no: SAFE, re: /wall[- ]?wash|asymmetric|graz(?:er|ing)|batwing/ },
    { k: 'adj', l: 'Adjustable aiming', g: 'Beam', pct: [10, 25], no: SAFE.concat('track', 'flood', 'uplight', 'multi'), re: /adjustable (?!height)|gimbal/ },
    { k: 'finish', l: 'Custom color', g: 'Finish', pct: [10, 25], re: /custom (?:colou?r|finish|paint)|\bral\b/ },
    { k: 'metal', l: 'Plated or real metal', g: 'Finish', pct: [20, 50], re: /\bplated\b|(?:polished|satin|brushed|solid) (?:brass|nickel|chrome|copper)/ },
    { k: 'susp', l: 'Cable or stem kit', g: 'Mounting', ea: [20, 75], ft: [3, 8], no: SAFE.concat('pendant', 'chandelier', 'highbay', 'fan') },
    { k: 'trimless', l: 'Trimless or mud-in', g: 'Mounting', ea: [25, 80], ft: [8, 20], no: SAFE, re: /trimless|mud[- ]?in\b|flangeless|plaster[- ]in/ },
    { k: 'wet', l: 'Wet or damp rated', g: 'Location rating', pct: [10, 30], no: OUT.concat('pole') },
    { k: 'vandal', l: 'Vandal resistant', g: 'Location rating', pct: [15, 40], re: /vandal|tamper[- ]?(?:proof|resist)|\bik-?10\b|detention/ },
    { k: 'marine', l: 'Marine or pool finish', g: 'Location rating', pct: [10, 25], re: /marine[- ]?grade|natatorium|coastal/ },
    { k: 'food', l: 'Food or clean area rated', g: 'Location rating', pct: [20, 60], no: ['clean'], re: /\bnsf\b|clean ?room|food (?:service|grade|prep)/ },
    { k: 'haz', l: 'Hazardous location', g: 'Location rating', pct: [100, 250], re: /hazardous|explosion[- ]?proof|class (?:1|i),? div/ },
    { k: 'em', l: 'Emergency battery', g: 'Emergency', ea: [120, 200], ft: [15, 30], no: SAFE },
    { k: 'gen', l: 'Generator transfer device', g: 'Emergency', ea: [90, 200], ft: [10, 25], no: SAFE, re: /generator (?:transfer|circuit)|transfer (?:device|relay|switch)|ul ?924/ },
    { k: 'sensor', l: 'Built-in sensor or wireless', g: 'Controls', ea: [50, 150], ft: [6, 15], no: SAFE, re: /(?:integral|built-?in|on-?board|fixture mounted|with) (?:\w+ )?(?:occupancy|motion|daylight)? ?sensor|\bnlight\b|wavelinx|\bvive\b|wireless control/ },
    { k: 'pc', l: 'Built-in photocell', g: 'Controls', ea: [10, 35], ft: [2, 5], no: GEAR },
    { k: 'dual', l: 'Two circuits', g: 'Controls', ea: [20, 60], ft: [3, 8], no: SAFE, re: /(?:dual|two|2)[- ]circuit|separate(?:ly)? (?:switch|circuit|control)/ },
    { k: 'small', l: 'Small aperture, 3 in or less', g: 'Size', pct: [10, 30], no: SAFE, x: 'size' },
    { k: 'large', l: 'Large size', g: 'Size', pct: [10, 30], no: SAFE, x: 'size' },
    { k: 'size', l: 'Custom length, shape or curve', g: 'Size', pct: [15, 50], re: /custom (?:size|length|shape)|\bcurved\b|\bradius\b|field verif/ },
    { k: 'di', l: 'Direct and indirect', g: 'Construction', pct: [15, 35], no: SAFE, re: /direct\s*[\/&-]\s*indirect|up\s*\/\s*down|up and down/ },
    { k: 'louver', l: 'Louver or special lens', g: 'Construction', pct: [5, 15], no: SAFE, re: /louver|\bbaffle|regress|microprism|honeycomb|semi-?specular/ },
    { k: 'guard', l: 'Wire guard or cage', g: 'Construction', ea: [20, 60], ft: [4, 12], re: /wire ?guard|\bcage\b/ },
    { k: 'ic', l: 'IC or airtight housing', g: 'Construction', ea: [10, 35], ft: [2, 6], no: OUT.concat(SAFE), re: /\bic[- ]rated|air ?tight/ },
    { k: 'plenum', l: 'Chicago plenum', g: 'Construction', pct: [10, 25], re: /chicago plenum|\bccea\b/ },
    { k: 'partno', l: 'Other add-on in the part number', g: 'Part number', pct: [3, 10] },
    { k: 'baa', l: 'Buy American', g: 'Buying', pct: [5, 20], re: /buy american|\bbaba\b|\bbaa\b|\btaa\b/ },
    { k: 'quick', l: 'Quick ship', g: 'Buying', pct: [5, 15], re: /quick ?ship|expedite/ },
    { k: 'few', l: 'Small order', g: 'Buying', pct: [5, 15] }
  ];
  var BY = {}; MODS.forEach(function (m) { BY[m.k] = m; });
  var fits = function (m, kind) { return !(m.no && m.no.indexOf(kind) >= 0); };
  var unitOf = function (kind) { var K = KINDS[kind] || KINDS.other; return K[2] && kind !== 'linear' && kind !== 'shelf' ? 'ea' : 'ft'; };

  // A schedule's category is broad; its words often name the closer kind.
  var CLOSER = [
    ['combo', /exit.{0,40}(?:combo|heads)|combo.{0,30}exit/, ['exit', 'other']], ['chandelier', /chandelier/, ['pendant', 'other', 'flush']],
    ['vanity', /vanity|bath bar|mirror light/, ['sconce', 'other', 'linear']], ['neon', /\bneon\b/, ['tape', 'linear', 'other']],
    ['vapor', /vapou?r[- ]?(?:tight|proof)/, ['strip', 'linear', 'flush', 'other']], ['undercab', /under[- ]?(?:cabinet|counter|shelf)/, ['linear', 'tape', 'strip', 'other']],
    ['posttop', /post[- ]?top/, ['area', 'other', 'bollard']], ['canopy', /\bcanopy light|garage (?:light|fixture|luminaire)/, ['area', 'flush', 'other']],
    ['multi', /multi(?:ple)?[- ]?(?:head|lamp|light) recessed|(?:two|three|four|2|3|4)[- ]head recessed/, ['downlight', 'track', 'other']],
    ['clean', /clean ?room|\bmri\b/, ['troffer', 'other']], ['exam', /exam light|surgical/, ['troffer', 'other']],
    ['rail', /track rail|track section/, ['track', 'other']], ['fan', /ceiling fan/, ['pendant', 'flush', 'other']],
    ['emlight', /bug ?eye|emergency (?:light|unit)\b|twin[- ]head/, ['other']], ['path', /path ?light|landscape/, ['other', 'bollard']],
    ['pool', /underwater|pool light/, ['other', 'flood']], ['uv', /\buv-?c\b|disinfect/, ['other']], ['inverter', /^.{0,25}inverter/, ['other']],
    ['keypad', /^.{0,20}(?:keypad|scene control)/, ['other']], ['dimmer', /^.{0,20}wall (?:dimmer|switch)/, ['other']], ['sensorx', /^.{0,20}(?:occupancy|vacancy|daylight) sensor/, ['other']],
    ['gateway', /^.{0,20}(?:gateway|network bridge)/, ['other']], ['panel', /^.{0,20}(?:relay|dimming) panel/, ['other']], ['driver', /^.{0,10}(?:driver|power supply)/, ['other']]
  ];
  function kindOf(cat, text) {
    var c = KINDS[cat] ? cat : 'other', t = String(text || '').toLowerCase();
    for (var i = 0; i < CLOSER.length; i++) if (CLOSER[i][2].indexOf(c) >= 0 && CLOSER[i][1].test(t)) return CLOSER[i][0];
    return c;
  }

  // f: what the reader found on one row. Returns the option keys its price has to carry.
  // adders: [{key, val}] options the ordering guide marks as extra cost
  function read(f) {
    var on = {}, K = KINDS[f.kind] || KINDS.other, t = String(f.text || '').toLowerCase(), put = function (k) { if (fits(BY[k], f.kind)) on[k] = 1; };
    // "no uplight", "non-RGB" and "without sensor" ask for the opposite
    t = t.replace(/\b(?:no|non|not|without|omit|less)[- ]+(?:\w+[- ]){0,2}\w+/g, ' ');
    MODS.forEach(function (m) { if (m.re && m.re.test(t)) put(m.k); });
    var typ = f.perFt ? K[7] : f.unit === 'ft' ? 0 : K[6];
    if (f.lm && typ) { if (f.lm >= typ * 2.5) put('lm3'); else if (f.lm >= typ * 1.4) put('lm2'); }
    if (f.cct && (f.cct < 2500 || f.cct > 5000)) put('cctx');
    if (f.cri >= 95) put('cri95'); else if (f.cri >= 90) put('cri90');
    if (f.dim === 'ELV') put('phase');
    if (f.dim === 'DALI' || f.dim === 'DMX') put('dali');
    if (f.drv === 'remote' || (f.volt === '24V' && f.drv !== 'integral')) put('remote');
    if (f.beam && f.beam <= 15) put('optic');
    if (/custom|\bral\b/i.test(f.finish || '')) put('finish');
    if (f.mount === 'pendant') put('susp');
    if (f.wet || +f.ip >= 65) put('wet');
    if (f.em) put('em');
    if (f.pc) put('pc');
    if (f.size && /downlight|cylinder|multi/.test(f.kind)) { if (f.size <= 3) put('small'); else if (f.size >= 8) put('large'); }
    if (f.kind === 'pendant' && f.size >= 24) put('large');
    if (f.kind === 'troffer' && /\b2\s*(?:'|ft)?\s*x\s*4\b/.test(t)) put('large');
    var MAP = { em: 'em', control: 'sensor', finish: 'finish', optic: 'optic' };
    (f.adders || []).forEach(function (a) {
      if (a.key === 'finish' && (on.metal || on.finish)) return;
      if (a.key === 'control' && (on.pc || on.sensor || on.dual)) return;
      if (a.key === 'em' && (on.em || on.gen)) return;
      if (a.key === 'driver' && (on.dali || on.phase || on.lutron || on.lowdim)) return;
      if (a.key === 'cri' && (on.cri90 || on.cri95)) return;
      if (a.key === 'cct' && (on.cctx || on.tunable || on.warmdim || on.rgbw)) return;
      if (a.key === 'voltage' && on.v347) return;
      if (a.key === 'mounting' && (on.susp || on.trimless)) return;
      put(MAP[a.key] || 'partno');
    });
    return only(Object.keys(on));
  }
  // keeps the dearest of options that exclude each other, in the list's own order
  function only(keys) {
    var last = {}, L = MODS.filter(function (m) { return keys.indexOf(m.k) >= 0; });
    L.forEach(function (m) { if (m.x) last[m.x] = m.k; });
    return L.filter(function (m) { return !m.x || last[m.x] === m.k; }).map(function (m) { return m.k; });
  }

  // starting figures under the keys the page saves replacements with
  var ALLOW = {};
  Object.keys(KINDS).forEach(function (k) { var K = KINDS[k]; if (K[2]) ALLOW[k + '|ea'] = [K[2], K[3]]; if (K[4]) ALLOW[k + '|ft'] = [K[4], K[5]]; });
  MODS.forEach(function (m) { if (m.pct) ALLOW['mod:' + m.k + '|pct'] = m.pct; if (m.ea) ALLOW['mod:' + m.k + '|ea'] = m.ea; if (m.ft) ALLOW['mod:' + m.k + '|ft'] = m.ft; });
  // own figure per box, starting figure where a box is empty; a pair that is upside down is not used
  function pair(key, own) {
    var a = (own || {})[key] || (key === 'mod:em|ea' && (own || {})['emergency|ea']) || [], b = ALLOW[key], n = function (i) { return a[i] === '' || a[i] == null || !isFinite(+a[i]) ? (b ? b[i] : NaN) : +a[i]; };
    var lo = n(0), hi = n(1), pct = /^mod:/.test(key);
    return hi >= lo && (pct ? lo >= 0 : lo > 0) ? [lo, hi] : b || null;
  }
  // one option's range for a unit: {pct:[lo,hi]} or {add:[lo,hi]}
  function rate(k, unit, own) {
    var m = BY[k]; if (!m) return null;
    return m.pct ? { pct: pair('mod:' + k + '|pct', own) } : { add: pair('mod:' + k + '|' + unit, own) };
  }

  var api = { KINDS: KINDS, MODS: MODS, BY: BY, ALLOW: ALLOW, fits: fits, unitOf: unitOf, kindOf: kindOf, read: read, only: only, pair: pair, rate: rate };
  root.priceOptions = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : this);
