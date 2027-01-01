/* Alumni League Arizona: connects the website to Supabase.
 *
 * The page's code talks to a small "db / user / assets" interface. This file provides
 * that interface on top of the Supabase database in supabase/schema.sql:
 *   - everyone reads published athletes, news and ticket totals
 *   - admins (rows in the admins table) save straight to the live tables
 *   - anyone else with an account (email + password) sends additions and edits to the review queue
 * Without a config (config.js left blank) the page runs in example mode.
 */
(function () {
  "use strict";
  var cfg = window.AL_CONFIG || {};
  var AL = (window.AL = { demo: true, ready: Promise.resolve(), isAdmin: false, session: null, sb: null });
  AL.mediaUrl = function (path) { return /^https:\/\//.test(path || "") ? path : ""; };

  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase || !window.supabase.createClient) return;

  // Private preview: keep the page hidden until we know this visitor may see it.
  document.documentElement.classList.add("al-gated");
  (function () {
    var st = document.createElement("style");
    st.textContent = "html.al-gated body>*:not(.al-signin):not(.al-gate){visibility:hidden!important}" +
      "html.al-gated body{background:#0E1B33}";
    document.head.appendChild(st);
  })();

  var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  AL.demo = false;
  AL.sb = sb;
  AL.mediaUrl = function (path) {
    if (!path) return "";
    if (/^https:\/\//.test(path)) return path;
    return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
  };

  AL.access = null;
  AL.ready = sb.auth.getSession().then(function (r) {
    AL.session = (r && r.data && r.data.session) || null;
    return sb.rpc("site_access").then(function (x) {
      if (x.error) throw x.error;
      AL.access = x.data || { locked: true, allowed: false, admin: false };
      AL.isAdmin = !!AL.access.admin;
    });
  }).catch(function () { AL.access = AL.access || { error: true }; }).then(function () { paintAuth(); whenDom(paintGate); });

  // Reload when someone signs in or out (here, in another tab, or from a confirmation email),
  // but only after the first session check (the library also reports the stored session).
  var settled = false;
  AL.ready.then(function () { settled = true; });
  sb.auth.onAuthStateChange(function (ev, s) {
    if (!settled) return;
    if (!!s !== !!AL.session && (ev === "SIGNED_IN" || ev === "SIGNED_OUT")) location.reload();
  });

  function whenDom(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }

  /* ---------- errors the page understands ---------- */
  function fail(code, message) { var e = new Error(message || code); e.code = code; return e; }
  function mapError(err) {
    if (!err) return fail("unknown");
    if (err.code === "42501" || /row-level security|permission denied/i.test(err.message || "")) return fail("invalid_argument", err.message);
    if (err.code === "23505") return fail("duplicate", err.message);
    return fail(err.code || "unknown", err.message);
  }
  function need(r) { if (r.error) throw mapError(r.error); return r.data; }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)); }

  /* ---------- review queue ---------- */
  function queue(kind, targetId, payload, summary) {
    if (!AL.session) { AL.openSignIn("Sign in or create an account to send this to the league for review."); return Promise.reject(fail("signin")); }
    return sb.from("submissions").insert({
      kind: kind, target_id: targetId || null, payload: payload, summary: summary || null,
      origin: "user", submitted_by: AL.session.user.id
    }).then(function (r) { need(r); throw fail("queued", "Sent for review"); });
  }
  AL.queue = queue;

  /* ---------- collections ---------- */
  var MAP = {
    athletes: { view: "athlete_cards", tables: ["athletes", "awards"] },
    news: { view: "news_cards", tables: ["news"] },
    tickets: { view: "ticket_public", tables: ["tickets"] }
  };
  function snapshot(rows) {
    return { docs: (rows || []).map(function (r) {
      return { id: String(r.id), data: function () { var o = Object.assign({}, r); delete o.id; return o; } };
    }) };
  }
  var loaders = {};   // reload functions per collection, run after our own saves
  function refresh(name) { (loaders[name] || []).forEach(function (f) { f(); }); }
  AL.refresh = refresh;
  function subscribe(name, next, onErr) {
    var m = MAP[name], stopped = false, timer = null;
    function load() {
      sb.from(m.view).select("*").limit(10000).then(function (r) {
        if (stopped) return;
        if (r.error) { if (onErr) onErr(mapError(r.error)); return; }
        next(snapshot(r.data));
      });
    }
    function soon() { clearTimeout(timer); timer = setTimeout(load, 400); }
    load();
    (loaders[name] = loaders[name] || []).push(soon);
    var ch = sb.channel("al-" + name + "-" + uuid());
    m.tables.forEach(function (t) { ch.on("postgres_changes", { event: "*", schema: "public", table: t }, soon); });
    ch.subscribe();
    var poll = setInterval(load, 120000);
    return function () { stopped = true; clearInterval(poll); sb.removeChannel(ch); loaders[name] = (loaders[name] || []).filter(function (f) { return f !== soon; }); };
  }

  function athleteSummary(b) { return [b.name, b.sport, b.school].filter(Boolean).join(" · "); }

  function write(name, id, body) {
    return writeRaw(name, id, body).then(function (v) { refresh(name); return v; });
  }
  function writeRaw(name, id, body) {
    return AL.ready.then(function () {
      if (name === "tickets") {
        if (!AL.session) { AL.openSignIn("Sign in to reserve tickets. Your reservation is saved to your account."); throw fail("signin"); }
        return sb.from("tickets").upsert({
          user_id: AL.session.user.id, name: body.name, side: body.side,
          adult: body.adult || 0, student: body.student || 0, family: body.family || 0
        }).then(need);
      }
      if (name === "athletes") {
        if (AL.isAdmin) return sb.rpc("save_athlete", { p_id: id, p: body }).then(need);
        return queue(id ? "correction" : "athlete", id, body, athleteSummary(body));
      }
      if (name === "news") {
        if (AL.isAdmin) return sb.rpc("save_news", { p_id: id, p: body }).then(need);
        return queue("news", id, body, body.title);
      }
      throw fail("unsupported");
    });
  }
  function remove(name, id) {
    return removeRaw(name, id).then(function (v) { refresh(name); return v; });
  }
  function removeRaw(name, id) {
    return AL.ready.then(function () {
      if (name === "tickets") return sb.from("tickets").delete().eq("user_id", AL.session ? AL.session.user.id : "").then(need);
      if (name === "athletes") {
        if (AL.isAdmin) return sb.from("athletes").delete().eq("id", id).then(need);
        return queue("removal", id, { reason: "Removal requested from the alumni database" }, "Remove athlete");
      }
      if (name === "news") {
        if (AL.isAdmin) return sb.from("news").delete().eq("id", id).then(need);
        throw fail("invalid_argument");
      }
      throw fail("unsupported");
    });
  }
  function docRef(name, id) {
    return {
      id: id,
      set: function (b) { return write(name, id, b); },
      update: function (b) { return write(name, id, b); },
      delete: function () { return remove(name, id); }
    };
  }
  var db = Object.freeze({
    collection: function (name) {
      return {
        onSnapshot: function (next, err) { return subscribe(name, next, err); },
        doc: function (id) { return docRef(name, id || null); }
      };
    },
    doc: function (path) { var p = String(path).split("/"); return docRef(p[0], p[1] || null); }
  });

  var user = Object.freeze({
    id: function () { return AL.ready.then(function () { return AL.session ? AL.session.user.id : null; }); },
    can: function () { return Promise.resolve(true); },
    canEdit: function () { return true; }
  });

  var assets = Object.freeze({
    upload: function (blob) {
      return AL.ready.then(function () {
        if (!AL.session) { AL.openSignIn("Sign in to upload photos."); throw fail("signin"); }
        var ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
        var bucket = AL.isAdmin ? "media" : "inbox";
        var path = (AL.isAdmin ? "news/" : AL.session.user.id + "/") + uuid() + "." + ext;
        return sb.storage.from(bucket).upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false })
          .then(function (r) { if (r.error) throw fail(/mime|type/i.test(r.error.message) ? "unsupported_type" : "unknown", r.error.message); return { id: path }; });
      });
    },
    delete: function (path) {
      if (!AL.isAdmin || !/^news\//.test(path || "")) return Promise.resolve();
      return sb.storage.from("media").remove([path]).then(function () {});
    }
  });

  window.claude = Object.freeze({
    use: function (name) {
      if (name === "db") return Promise.resolve(db);
      if (name === "user") return AL.ready.then(function () { return user; });
      if (name === "assets") return Promise.resolve(assets);
      return Promise.resolve(null);
    }
  });

  /* ---------- accounts: email + password ---------- */
  var MIN_PW = 10;
  var dlg = null, mode = "signin", why = "", lockedMode = false;
  var CSS =
    ".al-signin{position:fixed;inset:0;z-index:60;background:rgba(8,12,20,.55);display:grid;place-items:center;padding:16px}" +
    ".al-signin[hidden]{display:none!important}" +
    ".al-card{width:min(430px,100%);max-height:calc(100vh - 32px);overflow:auto;background:var(--raised,#fff);color:var(--ink,#0E1B33);border-radius:16px;padding:22px;display:grid;gap:14px;box-shadow:0 20px 60px rgba(0,0,0,.35);font-family:var(--f-body,system-ui,sans-serif)}" +
    ".al-card h2{margin:0;font-family:var(--f-display,system-ui);font-size:30px;line-height:1;text-transform:uppercase;font-weight:800}" +
    ".al-card p{margin:0}.al-why{color:var(--muted,#5A6478)}" +
    ".al-card label{display:grid;gap:6px;font-size:13px;font-weight:700}" +
    ".al-card input{font:inherit;font-size:15px;color:inherit;background:var(--bg,#F4F5F7);border:1px solid var(--line,#DDE1E8);border-radius:10px;padding:10px 12px;width:100%;box-sizing:border-box}" +
    ".al-card input:focus{outline:2px solid var(--copper,#C0682C);outline-offset:0}" +
    ".al-pw{position:relative}.al-pw input{padding-right:64px}" +
    ".al-pw button{position:absolute;right:6px;top:50%;transform:translateY(-50%);font:inherit;font-size:12.5px;font-weight:700;border:0;background:none;color:var(--copper,#C0682C);cursor:pointer;padding:6px}" +
    ".al-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}" +
    ".al-card .al-go{font:inherit;font-weight:700;font-size:14px;cursor:pointer;border-radius:10px;padding:11px 18px;border:1px solid var(--copper,#C0682C);background:var(--copper,#C0682C);color:#fff}" +
    ".al-card .al-go[disabled]{opacity:.55;cursor:not-allowed}" +
    ".al-card .al-x{font:inherit;font-weight:700;font-size:14px;cursor:pointer;border-radius:10px;padding:11px 18px;border:1px solid var(--line,#DDE1E8);background:transparent;color:inherit}" +
    ".al-links{display:flex;gap:6px 16px;flex-wrap:wrap;font-size:13.5px}" +
    ".al-links button{font:inherit;font-weight:700;border:0;background:none;color:var(--copper,#C0682C);cursor:pointer;padding:0;text-decoration:underline}" +
    ".al-msg{font-size:14px;font-weight:600;min-height:1.2em}.al-msg.err{color:var(--red,#C8322B)}.al-msg.ok{color:var(--sage,#2F7D57)}" +
    ".al-hint{font-size:12.5px;color:var(--muted,#5A6478);font-weight:400}" +
    ".al-signin.al-locked{background:linear-gradient(160deg,#0E1B33,#16181B)}" +
    ".al-brandline{display:none;font-family:var(--f-display,system-ui);font-weight:800;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--copper,#C0682C)}" +
    ".al-locked .al-brandline{display:block}" +
    ".al-gate{position:fixed;inset:0;z-index:61;display:grid;place-items:center;padding:16px;background:linear-gradient(160deg,#0E1B33,#16181B);font-family:var(--f-body,system-ui,sans-serif)}" +
    ".al-gate[hidden]{display:none!important}";
  var MODES = {
    signin: { title: "Sign in", go: "Sign in", pw: true, pwAuto: "current-password", links: [["signup", "Create an account"], ["forgot", "Forgot password?"]] },
    signup: { title: "Create an account", go: "Create account", pw: true, confirm: true, pwAuto: "new-password", links: [["signin", "I already have an account"]] },
    forgot: { title: "Reset your password", go: "Email me a reset link", pw: false, links: [["signin", "Back to sign in"]] },
    newpw:  { title: "Choose a new password", go: "Save new password", pw: true, confirm: true, noEmail: true, pwAuto: "new-password", links: [] }
  };
  function q(sel) { return dlg.querySelector(sel); }
  function say(text, kind) { var m = q(".al-msg"); m.textContent = text || ""; m.className = "al-msg" + (kind ? " " + kind : ""); }
  function buildDialog() {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    dlg = document.createElement("div");
    dlg.className = "al-signin"; dlg.hidden = true;
    dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-labelledby", "alSignTitle");
    dlg.innerHTML =
      '<form class="al-card" novalidate><span class="al-brandline">Alumni League Arizona · Private preview</span><h2 id="alSignTitle"></h2><p class="al-why"></p>' +
      '<label class="al-email">Email<input name="email" type="email" autocomplete="email" placeholder="you@school.org" required></label>' +
      '<label class="al-pass">Password<span class="al-pw"><input name="password" type="password" minlength="' + MIN_PW + '" required><button type="button" data-show>Show</button></span>' +
      '<span class="al-hint">At least ' + MIN_PW + ' characters.</span></label>' +
      '<label class="al-conf">Confirm password<input name="confirm" type="password" autocomplete="new-password" minlength="' + MIN_PW + '"></label>' +
      '<p class="al-msg" aria-live="polite"></p>' +
      '<div class="al-row"><button class="al-go" type="submit"></button><button class="al-x" type="button" data-close>Cancel</button></div>' +
      '<div class="al-links"></div>' +
      '<p class="al-hint">Everything you add or change is reviewed by a league admin before it appears on the site. Your email is never shown publicly.</p></form>';
    document.body.appendChild(dlg);
    q("[data-close]").onclick = close;
    dlg.addEventListener("click", function (e) { if (e.target === dlg && !lockedMode) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && dlg && !dlg.hidden && !lockedMode) close(); });
    q("[data-show]").onclick = function () {
      var on = q("[name=password]").type === "password";
      q("[name=password]").type = q("[name=confirm]").type = on ? "text" : "password";
      this.textContent = on ? "Hide" : "Show";
    };
    q("form").addEventListener("submit", submit);
  }
  function setMode(m) {
    mode = m; var c = MODES[m];
    q("#alSignTitle").textContent = c.title;
    q(".al-go").textContent = c.go;
    q(".al-why").textContent = m === "signin" ? (why || (lockedMode ? "This site is in development. Sign in with the account the league gave you to preview it." : "Sign in to add or update records.")) :
      m === "signup" ? "Create an account to add athletes, suggest corrections, post stories and send team photos." :
      m === "forgot" ? "We'll email you a link to choose a new password." : "Enter a new password for your account.";
    q(".al-email").hidden = !!c.noEmail;
    q(".al-pass").hidden = !c.pw; q(".al-pass .al-hint").hidden = !c.confirm;
    q(".al-conf").hidden = !c.confirm;
    q("[name=password]").setAttribute("autocomplete", c.pwAuto || "current-password");
    q("[name=password]").value = ""; q("[name=confirm]").value = "";
    var L = q(".al-links"); L.textContent = "";
    q("[data-close]").hidden = lockedMode;
    q(".al-card > .al-hint:last-child").textContent = lockedMode ? "Preview access is by invitation. Ask a league admin if you need an account." :
      "Everything you add or change is reviewed by a league admin before it appears on the site. Your email is never shown publicly.";
    c.links.filter(function (l) { return !(lockedMode && l[0] === "signup"); }).forEach(function (l) { var b = document.createElement("button"); b.type = "button"; b.textContent = l[1]; b.onclick = function () { setMode(l[0]); say(""); focusFirst(); }; L.appendChild(b); });
    say("");
  }
  function focusFirst() { setTimeout(function () { var ae = document.activeElement; if (ae && ae.tagName === "INPUT" && dlg.contains(ae)) return; var f = [].filter.call(dlg.querySelectorAll("input"), function (i) { return !i.closest("[hidden]"); })[0]; if (f) f.focus(); }, 30); }
  function close() { if (dlg) dlg.hidden = true; }
  function friendly(err) {
    var m = String(err && (err.code || err.message) || "");
    if (/invalid_credentials|invalid login/i.test(m)) return "That email and password don't match. Try again or reset your password. If you are having trouble logging into your account, email support@alumnileague.com.";
    if (/email_not_confirmed|not confirmed/i.test(m)) return "Confirm your email first. Check your inbox for the confirmation link.";
    if (/user_already_exists|already registered/i.test(m)) return "There's already an account with that email. Sign in instead.";
    if (/weak_password|password should/i.test(m)) return "Choose a stronger password: at least " + MIN_PW + " characters, not a common one.";
    if (/rate|too many|over_email_send_rate_limit/i.test(m)) return "Too many tries. Wait a few minutes and try again.";
    if (/same_password/i.test(m)) return "Choose a password you haven't used for this account.";
    return "Something went wrong. Check your connection and try again. If you are having trouble logging into your account, email support@alumnileague.com.";
  }
  function submit(e) {
    e.preventDefault();
    var email = q("[name=email]").value.trim(), pw = q("[name=password]").value, conf = q("[name=confirm]").value;
    var c = MODES[mode], go = q(".al-go");
    if (!c.noEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say("Enter your email address.", "err"); return; }
    if (c.pw && !pw) { say("Enter your password.", "err"); return; }
    if (c.confirm && pw.length < MIN_PW) { say("Use at least " + MIN_PW + " characters.", "err"); return; }
    if (c.confirm && pw !== conf) { say("The two passwords don't match.", "err"); return; }
    go.disabled = true; say(mode === "forgot" ? "Sending…" : "Working…");
    var back = location.origin + location.pathname;
    var p = mode === "signin" ? sb.auth.signInWithPassword({ email: email, password: pw }) :
      mode === "signup" ? sb.auth.signUp({ email: email, password: pw, options: { emailRedirectTo: back } }) :
      mode === "forgot" ? sb.auth.resetPasswordForEmail(email, { redirectTo: back }) :
      sb.auth.updateUser({ password: pw });
    p.then(function (r) {
      if (r.error) { say(friendly(r.error), "err"); return; }
      if (mode === "signin") { say("Signed in.", "ok"); return; }            // the page reloads itself
      if (mode === "signup") {
        if (r.data && r.data.session) { say("Account created. You're signed in.", "ok"); return; }
        setMode("signin"); say("Check your email and select the confirmation link, then sign in here.", "ok"); return;
      }
      if (mode === "forgot") { say("If that email has an account, a reset link is on its way.", "ok"); return; }
      say("Password saved. You're signed in.", "ok"); setTimeout(function () { location.replace(back); }, 1200);
    }).catch(function (err) { say(friendly(err), "err"); }).then(function () { go.disabled = false; });
  }
  AL.openSignIn = function (reason, startMode, opts) {
    if (!dlg) buildDialog();
    lockedMode = !!(opts && opts.locked);
    dlg.classList.toggle("al-locked", lockedMode);
    why = reason || "";
    setMode(startMode || "signin");
    dlg.hidden = false; focusFirst();
  };
  AL.signOut = function () { return sb.auth.signOut(); };
  // arriving from a password reset email
  var recovering = /type=recovery/.test(location.hash + location.search);
  sb.auth.onAuthStateChange(function (ev) { if (ev === "PASSWORD_RECOVERY") { recovering = true; whenDom(function () { AL.openSignIn("", "newpw", { locked: gated() }); }); } });
  AL.ready.then(function () { if (recovering && AL.session) whenDom(function () { if (!dlg || dlg.hidden) AL.openSignIn("", "newpw", { locked: gated() }); }); });

  /* ---------- private preview gate ---------- */
  function gated() { return document.documentElement.classList.contains("al-gated"); }
  var gate = null;
  function gateScreen(title, text, button) {
    if (!dlg) buildDialog();
    if (!gate) { gate = document.createElement("div"); gate.className = "al-gate"; gate.setAttribute("role", "alertdialog"); gate.setAttribute("aria-labelledby", "alGateT"); document.body.appendChild(gate); }
    gate.innerHTML = '<div class="al-card" style="display:grid;gap:14px"><span class="al-brandline" style="display:block">Alumni League Arizona · Private preview</span>' +
      '<h2 id="alGateT"></h2><p class="al-why"></p><div class="al-row"></div></div>';
    gate.querySelector("h2").textContent = title;
    gate.querySelector(".al-why").textContent = text;
    if (button) { var b = document.createElement("button"); b.className = "al-go"; b.type = "button"; b.textContent = button[0]; b.onclick = button[1]; gate.querySelector(".al-row").appendChild(b); }
    gate.hidden = false;
  }
  function paintGate() {
    var a = AL.access || {};
    if (a.error) { gateScreen("Can't load the site", "The site couldn't reach its database. Check your connection and reload the page.", ["Reload", function () { location.reload(); }]); return; }
    if (!a.locked || a.allowed) {
      document.documentElement.classList.remove("al-gated");
      if (gate) gate.hidden = true;
      return;
    }
    var m = document.querySelector('meta[name="robots"]') || document.head.appendChild(document.createElement("meta"));
    m.setAttribute("name", "robots"); m.setAttribute("content", "noindex, nofollow");
    if (!AL.session) { if (!recovering) AL.openSignIn("", "signin", { locked: true }); return; }
    gateScreen("No preview access yet",
      "You're signed in as " + (AL.session.user.email || "this account") + ", but this account isn't on the preview list. Ask a league admin to add it.",
      ["Sign out", function () { sb.auth.signOut(); }]);
  }

  function paintAuth() {
    var b = document.getElementById("authBtn");
    if (!b) return;
    b.hidden = false;
    if (AL.session) {
      b.textContent = AL.isAdmin ? "Admin" : "Sign out";
      b.onclick = AL.isAdmin ? function () { location.href = "admin.html"; } : function () { sb.auth.signOut(); };
      b.title = AL.session.user.email || "";
    } else {
      b.textContent = "Sign in";
      b.onclick = function () { AL.openSignIn(); };
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintAuth); else paintAuth();
})();
