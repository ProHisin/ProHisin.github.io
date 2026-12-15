/* ═════════ prohisin.com 全站共用 Google 登入（Firebase Authentication）═════════
   用法：任何 prohisin.com 底下的頁面（首頁、/daily-char/、/Study/…）加這兩行：
     <div data-site-auth></div>                         ← 登入按鈕要出現的位置
     <script type="module" src="/auth.js"></script>
   同一個網域共用登入狀態，在任何一頁登入，其他頁也會是登入的。

   按鈕外觀用 CSS 變數調整（寫在放按鈕的元素或它的上層）：
     --sa-color 文字與框線顏色、--sa-bg 底色、--sa-border 框線、--sa-radius 圓角、
     --sa-height 高度、--sa-initial-fg 沒大頭照時首字顏色、--sa-font-size 字級、--sa-spacing 字距、--sa-menu-accent 選單強調色
   語言跟著 <html lang> 走（zh / en / ja / ru / vi / de），切換語言時自動更新。

   給其他程式用：
     window.siteAuth.user              目前登入的人（沒登入是 null）
     window.siteAuth.signIn() / signOut()
     window.siteAuth.getIdToken()      之後要接後端（例如 Cloudflare Workers）驗證身分時用
     window.siteAuth.isOwner           登入的是不是站長本人（OWNER_UID）
     window.siteAuth.saveDoc(name, data)  站長把資料寫進 Firestore 的 site/{name}（只有站長有權限）
   公開讀取資料：siteDocUrl(name) 的 Firestore REST 網址，或直接用下面的 window.siteLoadDoc(name, 備用 JSON 網址)。
     document.addEventListener("site-auth", e => e.detail)   登入狀態改變時觸發（detail 是 user 或 null） */

// ✏️ Firebase 主控台 → 專案設定 → 你的應用程式 → 網頁應用程式的 firebaseConfig（公開資訊，可以放這裡）
// apiKey 留空時，登入按鈕不會出現。
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCCr7y1uyFmURxoPYOF8enzagxqlgWRCS0",
  authDomain: "prohisin.firebaseapp.com",
  projectId: "prohisin",
  storageBucket: "prohisin.firebasestorage.app",
  messagingSenderId: "769652003579",
  appId: "1:769652003579:web:70a3a8ee22f0b9dfbf965e"
};
const FIREBASE_VERSION = "13.5.1";
// ✏️ 站長本人的 Google 帳號 UID（Firebase 主控台 → Authentication → 使用者，登入一次後就會出現）。
// 這個帳號登入時才會出現編輯功能；Firestore 規則也要填同一個 UID，才是真正的權限控管。
const OWNER_UID = "B4CLj3y69abz4xrhlosdRWUZS553";

// 網站內容存在 Firestore 的 site/{name}，欄位 json 是整份資料的 JSON 字串。
const docUrl = name => `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/site/${encodeURIComponent(name)}`;
// 任何人都能讀：先讀 Firestore，沒有的話讀舊的 JSON 檔（還沒搬家前的資料）。
window.siteLoadDoc = async (name, fallbackUrl) => {
  try {
    const r = await fetch(`${docUrl(name)}?key=${FIREBASE_CONFIG.apiKey}`, { cache: "no-store" });
    if (r.ok) { const d = await r.json(); const j = d.fields && d.fields.json && d.fields.json.stringValue; if (j) return JSON.parse(j); }
  } catch (e) {}
  if (!fallbackUrl) return null;
  const r = await fetch(`${fallbackUrl}${fallbackUrl.includes("?") ? "&" : "?"}t=${Date.now()}`, { cache: "no-store" });
  return r.ok ? r.json() : null;
};

const TEXT = {
  zh: { in: "登入", out: "登出", err: "Google 登入失敗，請再試一次。" },
  en: { in: "Sign in", out: "Sign out", err: "Google sign-in failed. Please try again." },
  ja: { in: "ログイン", out: "ログアウト", err: "Google ログインに失敗しました。もう一度お試しください。" },
  ru: { in: "Войти", out: "Выйти", err: "Не удалось войти через Google. Попробуйте ещё раз." },
  vi: { in: "Đăng nhập", out: "Đăng xuất", err: "Đăng nhập Google thất bại. Vui lòng thử lại." },
  de: { in: "Anmelden", out: "Abmelden", err: "Google-Anmeldung fehlgeschlagen. Bitte erneut versuchen." }
};
const tx = k => (TEXT[(document.documentElement.lang || "zh").slice(0, 2).toLowerCase()] || TEXT.zh)[k];

const G_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-1.9 3.3-4.8 3.3-8.1z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z"/></svg>`;

const CSS = `
.site-auth{position:relative;display:inline-block;font:inherit;color-scheme:light}
.site-auth>button{display:inline-flex;align-items:center;gap:7px;height:var(--sa-height,30px);padding:0 11px;
  border:var(--sa-border,1px solid currentColor);border-radius:var(--sa-radius,0);background:var(--sa-bg,transparent);
  color:var(--sa-color,inherit);font:inherit;font-size:var(--sa-font-size,12px);letter-spacing:var(--sa-spacing,.08em);
  line-height:1;white-space:nowrap;cursor:pointer;transition:opacity .2s ease,background-color .2s ease}
.site-auth>button:hover{opacity:.85}
.site-auth>button svg{width:14px;height:14px;flex:none}
.site-auth>button img{width:20px;height:20px;border-radius:50%;flex:none}
.site-auth .sa-initial{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;background:var(--sa-color,#666);color:var(--sa-initial-fg,#fff);font-size:12px;letter-spacing:0;flex:none}
.site-auth .sa-name{max-width:9em;overflow:hidden;text-overflow:ellipsis}
.site-auth .sa-menu{position:absolute;top:calc(100% + 8px);right:0;z-index:1000;min-width:220px;padding:8px 0;
  background:#fff;color:#1b1b1b;border:1px solid rgba(0,0,0,.12);border-radius:8px;box-shadow:0 14px 36px -14px rgba(0,0,0,.35);
  font-size:14px;letter-spacing:normal;text-align:left;text-transform:none}
.site-auth .sa-menu[hidden]{display:none}
.site-auth .sa-who{padding:4px 18px 10px;margin-bottom:6px;border-bottom:1px solid rgba(0,0,0,.1);line-height:1.5}
.site-auth .sa-who small{display:block;font-size:12px;color:#777;overflow-wrap:anywhere}
.site-auth .sa-menu button{display:block;width:100%;padding:9px 18px;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.site-auth .sa-menu button:hover,.site-auth .sa-menu button:focus-visible{outline:none;background:rgba(0,0,0,.05);color:var(--sa-menu-accent,inherit)}
@media (max-width:560px){.site-auth .sa-name{display:none}.site-auth>button{padding:0 9px}}
`;

const listeners = new Set();
window.siteAuth = {
  user: null, ready: false, isOwner: false,
  signIn: async () => {}, signOut: async () => {}, getIdToken: async () => null,
  onChange(cb) { listeners.add(cb); if (this.ready) cb(this.user); return () => listeners.delete(cb); }
};

if (FIREBASE_CONFIG.apiKey) {
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
  const { initializeApp } = await import(`${base}/firebase-app.js`);
  const { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } = await import(`${base}/firebase-auth.js`);
  const auth = getAuth(initializeApp(FIREBASE_CONFIG));
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  const sa = window.siteAuth;
  sa.signIn = async () => {
    try { await signInWithPopup(auth, provider); }
    catch (e) {
      if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return;
      console.error(e); alert(tx("err"));
    }
  };
  sa.signOut = () => signOut(auth);
  sa.getIdToken = () => auth.currentUser ? auth.currentUser.getIdToken() : Promise.resolve(null);
  sa.saveDoc = async (name, data) => {
    const token = await sa.getIdToken();
    if (!token) throw new Error("not-signed-in");
    const r = await fetch(`${docUrl(name)}?updateMask.fieldPaths=json&key=${FIREBASE_CONFIG.apiKey}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { json: { stringValue: JSON.stringify(data) } } })
    });
    if (!r.ok) { const e = new Error(`save-failed-${r.status}`); e.status = r.status; throw e; }
  };

  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.prepend(style); // 放最前面，頁面自己的 CSS 可以覆蓋

  const slots = [...document.querySelectorAll("[data-site-auth]")];
  const draw = () => slots.forEach(slot => render(slot, sa.user));
  function render(slot, u) {
    slot.classList.add("site-auth");
    if (!u) {
      slot.innerHTML = `<button type="button" aria-label="${tx("in")}">${G_ICON}<span class="sa-name"></span></button>`;
      slot.querySelector(".sa-name").textContent = tx("in");
      slot.firstElementChild.onclick = sa.signIn;
      return;
    }
    const name = u.displayName || u.email || "";
    slot.innerHTML = `<button type="button" aria-haspopup="menu" aria-expanded="false"><span class="sa-name"></span></button>
      <div class="sa-menu" role="menu" hidden><div class="sa-who"><span></span><small></small></div><button type="button" role="menuitem"></button></div>`;
    const btn = slot.firstElementChild, menu = slot.querySelector(".sa-menu");
    btn.setAttribute("aria-label", name);
    btn.querySelector(".sa-name").textContent = name;
    if (u.photoURL) { const img = new Image(); img.src = u.photoURL; img.alt = ""; img.referrerPolicy = "no-referrer"; btn.prepend(img); }
    else { const i = document.createElement("span"); i.className = "sa-initial"; i.textContent = [...name][0] || "?"; btn.prepend(i); }
    menu.querySelector(".sa-who span").textContent = u.displayName || "";
    menu.querySelector(".sa-who small").textContent = u.email || "";
    const out = menu.querySelector("[role=menuitem]");
    out.textContent = tx("out");
    const setOpen = open => { menu.hidden = !open; btn.setAttribute("aria-expanded", String(open)); };
    btn.onclick = () => setOpen(menu.hidden);
    out.onclick = () => { setOpen(false); sa.signOut(); };
  }
  // 點外面或按 Esc 關掉選單
  const closeMenus = (e, refocus) => slots.forEach(slot => {
    const menu = slot.querySelector(".sa-menu");
    if (!menu || menu.hidden || (e.type === "click" && slot.contains(e.target))) return;
    menu.hidden = true; slot.firstElementChild.setAttribute("aria-expanded", "false");
    if (refocus) slot.firstElementChild.focus();
  });
  document.addEventListener("click", e => closeMenus(e));
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeMenus(e, true); });

  // 首頁切換語言時 <html lang> 會變，跟著重畫
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  onAuthStateChanged(auth, u => {
    sa.user = u; sa.ready = true; sa.isOwner = !!(u && OWNER_UID && u.uid === OWNER_UID); draw();
    listeners.forEach(cb => cb(u));
    document.dispatchEvent(new CustomEvent("site-auth", { detail: u }));
  });
}
