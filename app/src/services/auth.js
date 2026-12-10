/* Auth service. Same interface for both backends:
   getSession() -> {email}|null, signUp(name,email,pw), signIn(email,pw), signOut(), oauth(provider), magic(email),
   resetPassword(email) (sends the link), updatePassword(pw) (after the recovery link)
   getProfile() -> {name,email,photo,phone}, updateProfile({name,photo,phone}) -> the saved profile.
   accountKind() -> "password" | "word" (what the user types to confirm deleting the account), deleteAccount(secret) deletes the account and its data; rejects {wrong:true} on a wrong password.
   getConsent() -> true when the current terms version is approved, acceptTerms() records the approval now.
   signUp/signIn resolve {session:boolean}. oauth/magic reject {demo:true} in demo mode. */
import { getClient } from "./supabaseClient.js";
import { createImageStore } from "./imageStore.js";
import { TERMS_VERSION } from "../terms.js";

var DEMO_KEY = "savings_demo_session_v1";
var pendingDemo = null;
var DEMO_PROFILE_KEY = "savings_profile_v1";
function clean(p) {
  return { name: String(p.name || "").trim(), photo: p.photo || null, phone: String(p.phone || "").trim() };
}

function createDemoAuth() {
  var mem = null, api;
  function read() { try { return localStorage.getItem(DEMO_KEY); } catch (e) { return mem; } }
  function write(v) {
    try { if (v === null) localStorage.removeItem(DEMO_KEY); else localStorage.setItem(DEMO_KEY, v); } catch (e) {}
    mem = v;
  }
  api = {
    getSession: function () { var v = read(); return Promise.resolve(v ? JSON.parse(v) : null); },
    signUp: function (name, email) {
      var data = JSON.stringify({ email: email, name: name, terms: TERMS_VERSION });
      if (/\+verify@/.test(email)) { pendingDemo = data; return Promise.resolve({ session: false }); } /* demo of the confirmation code */
      write(data); return Promise.resolve({ session: true });
    },
    verifyCode: function (email, code) {
      if (code !== "123456" || !pendingDemo) return Promise.reject(new Error("invalid otp"));
      write(pendingDemo); pendingDemo = null; return Promise.resolve({ session: true });
    },
    resendCode: function () { return Promise.resolve(); },
    getConsent: function () { var v = read(); return Promise.resolve(!!v && JSON.parse(v).terms === TERMS_VERSION); },
    accountKind: function () { return Promise.resolve("word"); },
    deleteAccount: function () {
      try { Object.keys(localStorage).filter(function (k) { return k.indexOf("savings_") === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
      mem = null; return Promise.resolve();
    },
    acceptTerms: function () { var v = read(); if (v) { v = JSON.parse(v); v.terms = TERMS_VERSION; write(JSON.stringify(v)); } return Promise.resolve(); },
    signIn: function (email) { write(JSON.stringify({ email: email })); return Promise.resolve({ session: true }); },
    signOut: function () { write(null); return Promise.resolve(); },
    getProfile: function () {
      var s = read(); s = s ? JSON.parse(s) : {};
      var saved = {};
      try { saved = JSON.parse(localStorage.getItem(DEMO_PROFILE_KEY) || "{}"); } catch (e) {}
      return Promise.resolve({ name: saved.name || s.name || "", email: s.email || "", photo: saved.photo || null, phone: saved.phone || "" });
    },
    updateProfile: function (p) {
      var c = clean(p);
      try { localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(c)); }
      catch (e) { return Promise.reject({ storage: true }); }
      return api.getProfile();
    },
    oauth: function () { return Promise.reject({ demo: true }); },
    magic: function () { return Promise.reject({ demo: true }); },
    resetPassword: function () { return Promise.resolve(); }, /* demo: pretend the link was sent */
    updatePassword: function () { return Promise.reject({ demo: true }); }
  };
  return api;
}

function createSupabaseAuth(config) {
  var back = function () { return window.location.href.split("#")[0]; };
  function ok(r) { if (r.error) throw r.error; return r; }
  function client() { return getClient(config); }
  var images = createImageStore(config), knownPhoto = null, providerPhoto = null; /* providerPhoto: the Google picture, shown when no own picture is saved; never written to the profile */
  return {
    getSession: function () {
      return client().then(function (c) { return c.auth.getSession(); })
        .then(function (r) {
          var u = r.data.session && r.data.session.user;
          return u ? { email: u.email, name: (u.user_metadata && u.user_metadata.name) || "" } : null;
        });
    },
    getProfile: function () {
      return client().then(function (c) {
        return c.auth.getSession().then(function (r) {
          var u = r.data.session && r.data.session.user;
          if (!u) throw new Error("no session");
          return c.from("profiles").select("name,phone,photo").eq("id", u.id).maybeSingle().then(function (res) {
            if (res.error) throw res.error;
            var row = res.data || {};
            knownPhoto = row.photo || null;
            var meta = u.user_metadata || {}, pic = meta.avatar_url || meta.picture || null;
            providerPhoto = typeof pic === "string" && pic.indexOf("https://") === 0 ? pic : null;
            return { name: row.name || meta.name || meta.full_name || "", email: u.email, photo: row.photo || providerPhoto, phone: row.phone || "" };
          });
        });
      });
    },
    updateProfile: function (p) {
      var cl = clean(p);
      return client().then(function (c) {
        return c.auth.getSession().then(function (r) {
          var u = r.data.session && r.data.session.user;
          if (!u) throw new Error("no session");
          return images.resolve(cl.photo === providerPhoto ? null : cl.photo).then(function (photo) {
            return c.from("profiles").upsert({ id: u.id, name: cl.name || null, phone: cl.phone || null, photo: photo }).then(function (res) {
              if (res.error) throw res.error;
              if (knownPhoto && knownPhoto !== photo) images.discard(knownPhoto);
              knownPhoto = photo;
              return { name: cl.name, email: u.email, photo: photo || providerPhoto, phone: cl.phone };
            });
          });
        });
      });
    },
    /* the approval is also kept with the new account, so it is recorded on the first sign-in even when the email must be confirmed first */
    getConsent: function () {
      return client().then(function (c) {
        return c.auth.getSession().then(function (r) {
          var u = r.data.session && r.data.session.user;
          if (!u) throw new Error("no session");
          return c.from("profiles").select("terms_version").eq("id", u.id).maybeSingle().then(function (res) {
            if (res.error) throw res.error;
            if (res.data && res.data.terms_version === TERMS_VERSION) return true;
            var meta = u.user_metadata || {};
            if (meta.terms_version !== TERMS_VERSION) return false;
            return c.from("profiles").upsert({ id: u.id, terms_accepted_at: meta.terms_at || new Date().toISOString(), terms_version: TERMS_VERSION }).then(function (w) { if (w.error) throw w.error; return true; });
          });
        });
      });
    },
    accountKind: function () {
      return client().then(function (c) { return c.auth.getSession(); }).then(function (r) {
        var u = r.data.session && r.data.session.user, prov = u && u.app_metadata && u.app_metadata.providers;
        return !prov || prov.indexOf("email") >= 0 ? "password" : "word"; /* signed up with Google only: no password to type */
      });
    },
    /* Confirms with the password (accounts with one), removes the user's pictures, then the server function deletes the account and everything of it. */
    deleteAccount: function (secret) {
      return client().then(function (c) {
        return c.auth.getSession().then(function (r) {
          var u = r.data.session && r.data.session.user;
          if (!u) throw new Error("no session");
          var prov = u.app_metadata && u.app_metadata.providers, withPw = !prov || prov.indexOf("email") >= 0;
          var check = withPw ? c.auth.signInWithPassword({ email: u.email, password: secret }).then(function (x) { if (x.error) throw { wrong: true }; }) : Promise.resolve();
          return check.then(function () {
            return c.storage.from("images").list(u.id, { limit: 1000 }).then(function (l) {
              var names = (l.data || []).map(function (f) { return u.id + "/" + f.name; });
              return names.length ? c.storage.from("images").remove(names) : null;
            }).then(function () {}, function () {}); /* best effort */
          }).then(function () { return c.rpc("delete_my_account"); }).then(function (res) {
            if (res.error) throw res.error;
            return c.auth.signOut({ scope: "local" }).then(function () {}, function () {});
          });
        });
      });
    },
    acceptTerms: function () {
      return client().then(function (c) {
        return c.auth.getSession().then(function (r) {
          var u = r.data.session && r.data.session.user;
          if (!u) throw new Error("no session");
          return c.from("profiles").upsert({ id: u.id, terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION }).then(function (w) { if (w.error) throw w.error; });
        });
      });
    },
    signUp: function (name, email, pw) {
      return client().then(function (c) {
        return c.auth.signUp({ email: email, password: pw, options: { data: { name: name, terms_version: TERMS_VERSION, terms_at: new Date().toISOString() }, emailRedirectTo: back() } });
      }).then(ok).then(function (r) {
        /* Supabase hides existing accounts: a fake success with no identities, and no email is sent */
        if (r.data.user && r.data.user.identities && r.data.user.identities.length === 0) throw new Error("User already registered");
        return { session: !!r.data.session };
      });
    },
    /* the 6-digit code from the confirmation email: confirms the address and opens the session */
    verifyCode: function (email, code) {
      return client().then(function (c) { return c.auth.verifyOtp({ email: email, token: code, type: "signup" }); }).then(ok).then(function (r) { return { session: !!r.data.session }; });
    },
    resendCode: function (email) {
      return client().then(function (c) { return c.auth.resend({ type: "signup", email: email, options: { emailRedirectTo: back() } }); }).then(ok);
    },
    signIn: function (email, pw) {
      return client().then(function (c) { return c.auth.signInWithPassword({ email: email, password: pw }); })
        .then(ok).then(function () { return { session: true }; });
    },
    signOut: function () { return client().then(function (c) { return c.auth.signOut(); }); },
    oauth: function (provider) {
      return client().then(function (c) { return c.auth.signInWithOAuth({ provider: provider, options: { redirectTo: back(), queryParams: { prompt: "select_account" } } }); }).then(ok); /* always let the user pick the Google account */
    },
    magic: function (email) {
      return client().then(function (c) { return c.auth.signInWithOtp({ email: email, options: { emailRedirectTo: back() } }); }).then(ok);
    },
    resetPassword: function (email) {
      return client().then(function (c) { return c.auth.resetPasswordForEmail(email, { redirectTo: back() }); }).then(ok);
    },
    updatePassword: function (pw) {
      return client().then(function (c) { return c.auth.updateUser({ password: pw }); }).then(ok);
    }
  };
}

export function createAuth(config) {
  return config.mode === "supabase" ? createSupabaseAuth(config) : createDemoAuth();
}
