/*
  netlify/functions/quick.js
  ==========================
  Serverless function for the QUICK RESPONSE version (quick.html).

  It does NOT call an AI model, so it needs no Anthropic key and has no usage
  cost. The scenario bank and marking rules live in ../lib/quick-data.js.

  Two actions, chosen by the "action" field in the request:

    start   The student picks a level. We make a session number and a random
            seed, build the ticket, and store a new row in Supabase.
            Returns: sessionNumber, seed, level, ticket, options.

    submit  The student sends their decisions and Situation Report. We build
            the same incident again from the seed, mark the answers, update
            the Supabase row, and return the marked feedback.

  ENVIRONMENT VARIABLES (optional, set in the Netlify dashboard)
    SUPABASE_URL           your Supabase project URL
    SUPABASE_SERVICE_KEY   the service role key
  Without these the exercise still works. Results are just not stored.
*/

"use strict";

var crypto = require("crypto");
var data   = require("../lib/quick-data");

var TABLE = "/rest/v1/quick_sessions";
var MAX_BODY = 100000;               /* reject anything bigger than about 100 KB */
var SESSION_RE = /^SRT-\d{6}-[2-9A-HJ-NP-Z]{5}$/;

function json(status, obj) {
  return { statusCode: status, headers: { "Content-Type": "application/json" }, body: JSON.stringify(obj) };
}

/* Keep only a list of short strings (the answer ids). */
function cleanList(v) {
  if (!Array.isArray(v)) { return []; }
  return v.filter(function (x) { return typeof x === "string" && x.length <= 40; }).slice(0, 30);
}
/* Keep a text field as a string of limited length. */
function cleanText(v, max) {
  return (typeof v === "string" ? v : "").slice(0, max || 3000);
}

/* ---------------- Supabase helpers (never throw) ---------------- */
function dbReady() { return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY); }
function dbHeaders(extra) {
  var h = {
    "Content-Type": "application/json",
    "apikey": process.env.SUPABASE_SERVICE_KEY,
    "Authorization": "Bearer " + process.env.SUPABASE_SERVICE_KEY
  };
  Object.keys(extra || {}).forEach(function (k) { h[k] = extra[k]; });
  return h;
}
/* Insert a row. Returns "ok", "duplicate" or "failed". */
async function dbInsert(row) {
  if (!dbReady()) { return "skipped"; }
  try {
    var res = await fetch(process.env.SUPABASE_URL + TABLE, {
      method: "POST", headers: dbHeaders({ "Prefer": "return=minimal" }), body: JSON.stringify(row)
    });
    if (res.status === 409) { return "duplicate"; }
    if (!res.ok) { console.error("Supabase insert failed: " + res.status); return "failed"; }
    return "ok";
  } catch (e) { console.error("Supabase insert error: " + e.message); return "failed"; }
}
/* Update the row for a session number. Returns true if a row was changed. */
async function dbUpdate(sessionNumber, changes) {
  if (!dbReady()) { return "skipped"; }
  try {
    var res = await fetch(process.env.SUPABASE_URL + TABLE + "?session_number=eq." + encodeURIComponent(sessionNumber), {
      method: "PATCH", headers: dbHeaders({ "Prefer": "return=representation" }), body: JSON.stringify(changes)
    });
    if (!res.ok) { console.error("Supabase update failed: " + res.status); return "failed"; }
    var rows = await res.json();
    return Array.isArray(rows) && rows.length > 0 ? "ok" : "missing";
  } catch (e) { console.error("Supabase update error: " + e.message); return "failed"; }
}

/* ---------------- Handler ---------------- */
exports.handler = async function (event) {
  if (event.httpMethod !== "POST") { return json(405, { error: "Method not allowed" }); }
  if ((event.body || "").length > MAX_BODY) { return json(413, { error: "Request too large." }); }

  var body;
  try { body = JSON.parse(event.body || "{}"); }
  catch (e) { return json(400, { error: "Invalid JSON body" }); }

  /* ======================= START ======================= */
  if (body.action === "start") {
    var level = body.level;
    if (!data.LEVELS[level]) { return json(400, { error: "Choose BSBXCS302 or ICTCYS406." }); }

    var seed = crypto.randomInt(4294967296);
    var built = data.buildSession(seed, level, data.perthDateLabel());

    /* Make a unique session number. Try again if the database says it exists. */
    var sessionNumber = "", status = "";
    for (var attempt = 0; attempt < 5; attempt++) {
      sessionNumber = data.makeSessionNumber(crypto);
      status = await dbInsert({
        session_number: sessionNumber,
        level: level,
        seed: seed,
        scenario_id: built.pub.scenarioId,
        client: built.pub.ticket.client,
        ticket_number: built.pub.ticket.number,
        ticket: built.pub.ticket
      });
      if (status !== "duplicate") { break; }
    }

    return json(200, {
      sessionNumber: sessionNumber,
      seed: seed,
      level: level,
      levelName: data.LEVELS[level].name,
      ticket: built.pub.ticket,
      options: built.pub.options,
      stored: status === "ok"
    });
  }

  /* ======================= SUBMIT ======================= */
  if (body.action === "submit") {
    var lvl = body.level, sd = body.seed, sn = body.sessionNumber;
    if (!data.LEVELS[lvl]) { return json(400, { error: "Unknown level." }); }
    if (typeof sd !== "number" || !Number.isInteger(sd) || sd < 0 || sd >= 4294967296) {
      return json(400, { error: "This session is out of date. Please refresh the page and start again." });
    }
    if (typeof sn !== "string" || !SESSION_RE.test(sn)) {
      return json(400, { error: "This session is out of date. Please refresh the page and start again." });
    }

    var a = body.answers || {}, r = body.report || {};
    var answers = {
      playbook:   cleanText(a.playbook, 40),
      actions:    cleanList(a.actions),
      escalation: cleanText(a.escalation, 40),
      reports:    cleanList(a.reports),
      severity:   cleanText(a.severity, 40),
      evidence:   cleanList(a.evidence)
    };
    var report = {
      dateOfEntry: cleanText(r.dateOfEntry, 40), timeOfEntry: cleanText(r.timeOfEntry, 40),
      author: cleanText(r.author, 120),
      detected: cleanText(r.detected, 300), status: cleanText(r.status, 100),
      type: cleanText(r.type, 300), description: cleanText(r.description),
      scope: cleanText(r.scope), impact: cleanText(r.impact), severity: cleanText(r.severity),
      notifications: cleanText(r.notifications), assistance: cleanText(r.assistance),
      actions: cleanText(r.actions), notes: cleanText(r.notes), contact: cleanText(r.contact)
    };

    var rebuilt = data.buildSession(sd, lvl, "");
    var result = data.mark(rebuilt, answers, report);

    /* Save to Supabase. If the start row is missing, insert a full row. */
    var saved = await dbUpdate(sn, {
      student_name: report.author || null,
      answers: answers,
      report: report,
      result: result.criteria.map(function (c) { return { code: c.code, got: c.got, max: c.max, met: c.met }; }),
      score: result.total,
      max_score: result.max,
      completed_at: new Date().toISOString()
    });
    if (saved === "missing") {
      await dbInsert({
        session_number: sn, level: lvl, seed: sd, scenario_id: rebuilt.pub.scenarioId,
        client: rebuilt.pub.ticket.client, ticket_number: rebuilt.pub.ticket.number, ticket: rebuilt.pub.ticket,
        student_name: report.author || null, answers: answers, report: report,
        result: result.criteria.map(function (c) { return { code: c.code, got: c.got, max: c.max, met: c.met }; }),
        score: result.total, max_score: result.max, completed_at: new Date().toISOString()
      });
    }

    return json(200, { result: result, stored: saved === "ok" || saved === "missing" });
  }

  return json(400, { error: "Unknown action." });
};
