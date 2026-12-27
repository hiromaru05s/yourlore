import { menuIcon as homeIcon } from "../ui/designSystem";
// ============================================================
// LORE — login / register / forgot / reset screen.
// Email+password with verification, Google OAuth, password reset.
// URL params handled on mount: ?verified=1 (mail link success),
// ?reset=<token> (opens the new-password form).
// ============================================================
import type { App, Screen } from "../router";
import { api, type ApiError } from "../net/api";
import { t, onLangChange, esc } from "../i18n";
import { langSelectEl } from "../ui/langSelect";
import { DISCORD_INVITE, SUPPORT_EMAIL } from "../config";
import { aCapture, aIdentify } from "../net/analytics";
import { canUseLocalGuest } from "../dev/localAccount";

type Mode = "login" | "register" | "forgot" | "reset" | "verify" | "sent";

const AUTH_BRAND = `<div class="auth-brand"><img src="/art/brand/lore-logo-transparent.webp" alt="LORE" width="200" height="70"></div>`;

const GOOGLE_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;

export function mountLogin(app: App): Screen {
  const params = new URLSearchParams(location.search);
  const resetToken = params.get("reset") || "";
  const justVerified = params.get("verified") === "1";
  if (resetToken || justVerified) history.replaceState(null, "", "/");

  let mode: Mode = resetToken ? "reset" : "login";
  let notice: { html: string; ok: boolean } | null = justVerified ? { html: t("login.verified"), ok: true } : null;
  let lastEmail = "";
  let busy = false;

  const wrap = document.createElement("div");
  wrap.className = "screen";
  wrap.innerHTML = `
    <div class="topright-lang"></div>
    <div class="panel auth-card" id="card"></div>`;
  app.root.appendChild(wrap);
  wrap.querySelector(".topright-lang")!.appendChild(langSelectEl());
  const card = wrap.querySelector("#card") as HTMLElement;

  const sub = () => mode === "forgot" ? t("login.forgot.sub") : mode === "reset" ? t("login.reset.sub")
    : mode === "login" ? t("login.sub.login") : t("login.sub.register");
  const submitLabel = () => mode === "forgot" ? t("login.forgot.submit") : mode === "reset" ? t("login.reset.submit")
    : mode === "login" ? t("login.tab.login") : t("login.tab.register");

  const render = () => {
    if (mode === "verify" || mode === "sent") {
      const verify = mode === "verify";
      card.innerHTML = `${AUTH_BRAND}<h2 class="auth-confirm-title">${verify ? t("login.verify.sent") : t("login.forgot.sent")}</h2><p class="sub">${esc(lastEmail)}</p><div id="msg" class="auth-error ok" role="status"></div>${verify ? `<button class="btn btn-gold btn-block" id="resendVerify">${t("login.verify.resend")}</button>` : ""}<button class="btn btn-ghost btn-block" id="returnLogin">${t("login.back")}</button>`;
      card.querySelector<HTMLButtonElement>("#returnLogin")!.onclick = () => swap("login");
      card.querySelector<HTMLButtonElement>("#resendVerify")?.addEventListener("click", async e => {
        const btn=e.currentTarget as HTMLButtonElement; btn.disabled=true;
        try { await api.resendVerify(lastEmail); card.querySelector("#msg")!.textContent=t("login.verify.resent"); }
        catch { card.querySelector("#msg")!.textContent=t("login.err.generic"); }
        finally { btn.disabled=false; }
      });
      return;
    }

    const tabs = mode === "login" || mode === "register";
    card.innerHTML = `
      ${AUTH_BRAND}
      ${tabs ? `<div class="auth-tabs">
        <button data-m="login" class="${mode === "login" ? "on" : ""}">${t("login.tab.login")}</button>
        <button data-m="register" class="${mode === "register" ? "on" : ""}">${t("login.tab.register")}</button>
      </div>` : ""}
      <div class="sub">${sub()}</div>
      ${mode !== "reset" ? `<div class="form-row"><label class="field-label" for="email">${t("login.email")}</label><input class="input" id="email" type="email" placeholder="you@example.com" autocomplete="email"></div>` : ""}
      ${mode !== "forgot" ? `<div class="form-row"><label class="field-label" for="password">${mode === "reset" ? t("login.reset.newpw") : t("login.password")}</label><input class="input" id="password" type="password" placeholder="••••••••" autocomplete="${mode === "login" ? "current-password" : "new-password"}"></div>` : ""}
      <button class="btn btn-gold btn-block" id="submit">${submitLabel()}</button>
      ${mode === "login" ? `
      <div class="auth-links"><a id="helpLink">${t("login.help")}</a></div>
      <div class="login-help" id="helpPanel" style="display:none">
        <a id="helpReset">${homeIcon("settings")} ${t("login.help.reset")}</a>
        <a href="mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("[LORE] login help")}">${homeIcon("mail")} ${t("login.help.mail")}<span class="help-sub">${SUPPORT_EMAIL}</span></a>
        ${DISCORD_INVITE ? `<a href="${DISCORD_INVITE}" target="_blank" rel="noopener">${homeIcon("friends")} ${t("login.help.discord")}</a>` : ""}
      </div>` : ""}
      ${mode === "forgot" || mode === "reset" ? `<div class="auth-links"><a id="backLink">← ${t("login.back")}</a></div>` : ""}
      ${tabs ? `<div class="auth-or"><span>${t("login.or")}</span></div>
      <button class="btn btn-ghost btn-block google-btn" id="googleBtn">${GOOGLE_SVG}${t("login.google")}</button>
      ${canUseLocalGuest() ? `<button class="btn btn-ghost btn-block" id="localGuestBtn">게스트로 입장</button>` : ""}` : ""}
      <div class="auth-error" id="msg"></div>`;
    const em = card.querySelector("#email") as HTMLInputElement | null;
    if (em) em.value = lastEmail;
    bind();
    paintNotice();
  };

  const paintNotice = () => {
    const el = card.querySelector("#msg") as HTMLElement | null;
    if (!el) return;
    el.className = "auth-error" + (notice?.ok ? " ok" : "");
    el.innerHTML = notice?.html ?? "";
    const rs = el.querySelector("#resendLink") as HTMLElement | null;
    if (rs) rs.onclick = () => {
      void api.resendVerify(lastEmail).catch(() => { /* silent */ });
      notice = { html: t("login.verify.resent"), ok: true };
      paintNotice();
    };
  };

  const swap = (m: Mode) => { mode = m; notice = null; render(); };

  const bind = () => {
    card.querySelectorAll(".auth-tabs button").forEach((b) => {
      (b as HTMLElement).onclick = () => swap((b as HTMLElement).dataset.m as Mode);
    });
    (card.querySelector("#helpLink") as HTMLElement | null)?.addEventListener("click", () => {
      const p = card.querySelector("#helpPanel") as HTMLElement;
      p.style.display = p.style.display === "none" ? "flex" : "none";
    });
    (card.querySelector("#helpReset") as HTMLElement | null)?.addEventListener("click", () => swap("forgot"));
    (card.querySelector("#backLink") as HTMLElement | null)?.addEventListener("click", () => swap("login"));
    const g = card.querySelector("#googleBtn") as HTMLButtonElement | null;
    if (g) g.onclick = () => { location.href = api.googleUrl(); };
    const guest = card.querySelector("#localGuestBtn") as HTMLButtonElement | null;
    if (guest) guest.onclick = () => app.enterLocalGuest();
    const em = card.querySelector("#email") as HTMLInputElement | null;
    if (em) {
      em.oninput = () => { lastEmail = em.value; };
      em.onkeydown = (ev) => { if (ev.key === "Enter" && mode === "forgot") void go(); };
    }
    const pw = card.querySelector("#password") as HTMLInputElement | null;
    if (pw) pw.onkeydown = (ev) => { if (ev.key === "Enter") void go(); };
    (card.querySelector("#submit") as HTMLButtonElement).onclick = () => void go();
  };

  async function go(): Promise<void> {
    if (busy) return;
    const submit = card.querySelector("#submit") as HTMLButtonElement;
    const email = ((card.querySelector("#email") as HTMLInputElement | null)?.value ?? "").trim();
    const password = (card.querySelector("#password") as HTMLInputElement | null)?.value ?? "";
    notice = null; paintNotice();
    if (mode !== "reset" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { notice = { html: t("login.err.email"), ok: false }; paintNotice(); return; }
    if (mode !== "forgot" && password.length < 6) { notice = { html: t("login.err.pw"), ok: false }; paintNotice(); return; }
    busy = true;
    submit.disabled = true;
    submit.textContent = t("login.processing");
    try {
      if (mode === "login") {
        app.user = await api.login(email, password);
        aIdentify(app.user.id); aCapture("login", { method: "password" });
        app.afterLogin();
        return;
      }
      if (mode === "register") {
        const r = await api.register(email, password);
        aCapture("signup", { method: "password", needVerify: !r.user });
        if (r.user) { app.user = r.user; aIdentify(r.user.id); app.afterLogin(); return; }
        mode = "verify";
        notice = { html: t("login.verify.sent"), ok: true };
        render();
        return;
      }
      if (mode === "forgot") {
        await api.forgot(email);
        mode = "sent";
        notice = { html: t("login.forgot.sent"), ok: true };
        render();
        return;
      }
      // reset
      await api.resetPassword(resetToken, password);
      mode = "login";
      notice = { html: t("login.reset.done"), ok: true };
      render();
    } catch (ex) {
      const e = ex as ApiError;
      notice = e.needVerify
        ? { html: `${t("login.verify.needed")} <a id="resendLink" style="cursor:pointer;text-decoration:underline">${t("login.verify.resend")}</a>`, ok: false }
        : { html: esc(e.message || t("login.err.generic")), ok: false };
      render();
    } finally { busy = false; }
  }

  render();
  const unsub = onLangChange(render);
  return { destroy: unsub };
}
