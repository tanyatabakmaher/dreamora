/* The user's own yearly return and management fee per track. load() -> { trackId: { ret, fee } }; save(trackId, { ret, fee } | null) (null = back to the app's default).
   "local" keeps them in this browser (demo), "remote" one row per account and track (table user_track_rates, row level security). */
import { getClient } from "./supabaseClient.js";

var KEY = "preview_savings_track_rates_v1";

export function createLocalTrackRatesRepo() {
  function read() { try { return JSON.parse(window.localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  return {
    load: function () { return Promise.resolve(read()); },
    save: function (id, rate) {
      var all = read(); if (rate) all[id] = rate; else delete all[id];
      try { window.localStorage.setItem(KEY, JSON.stringify(all)); return Promise.resolve(); } catch (e) { return Promise.reject({ storage: true }); }
    }
  };
}

export function createRemoteTrackRatesRepo(config) {
  var client = function () { return getClient(config); };
  function ok(r) { if (r.error) throw r.error; return r; }
  return {
    load: function () {
      return client().then(function (c) { return c.from("user_track_rates").select("track_id,return_pct,fee_pct"); }).then(ok).then(function (r) {
        var out = {}; (r.data || []).forEach(function (x) { out[x.track_id] = { ret: Number(x.return_pct), fee: Number(x.fee_pct) }; }); return out;
      });
    },
    save: function (id, rate) {
      return client().then(function (c) {
        return rate ? c.from("user_track_rates").upsert({ track_id: id, return_pct: rate.ret, fee_pct: rate.fee, updated_at: new Date().toISOString() }, { onConflict: "user_id,track_id" })
          : c.from("user_track_rates").delete().eq("track_id", id);
      }).then(ok).then(function () {});
    }
  };
}

export function createTrackRatesRepo(config) {
  return config.mode === "supabase" ? createRemoteTrackRatesRepo(config) : createLocalTrackRatesRepo();
}
