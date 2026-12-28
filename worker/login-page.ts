const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Self-contained login screen. It works without JavaScript and references only public files under /login/. */
export function loginPage(o: { error?: string; next: string; room?: string }): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="theme-color" content="#8fd8ec">
<title>Cian &amp; Sarah: The Great Goose Rescue</title>
<link rel="icon" href="/login/icon.svg" type="image/svg+xml">
<link rel="preload" href="/login/bagel.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face{font-family:Bagel;src:url(/login/bagel.woff2) format("woff2");font-display:swap}
@font-face{font-family:Fredoka;src:url(/login/fredoka.woff2) format("woff2");font-weight:300 700;font-display:swap}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%}
body{font:500 1.0625rem/1.45 Fredoka,system-ui,sans-serif;color:#2b1b3d;background:#8fd8ec url(/login/hero.webp) center bottom/cover no-repeat fixed;min-height:100dvh;display:grid;align-items:center;justify-items:start;padding:max(1.25rem,4vmin) max(1.25rem,7vw)}
main{width:min(25rem,100%)}
h1{font:400 clamp(2.4rem,5.4vw,3.7rem)/.94 Bagel,Fredoka,sans-serif;margin:0 0 1.4rem;color:#fffbf2;-webkit-text-stroke:.22em #2b1b3d;paint-order:stroke fill;letter-spacing:.005em}
h1 small{display:block;font-size:.5em;line-height:1.2;color:#ffd34e;margin-bottom:.1em}
form{background:#fffbf2;border:4px solid #2b1b3d;border-radius:26px 26px 30px 22px;padding:1.4rem 1.4rem 1.6rem;box-shadow:0 8px 0 #2b1b3d}
p{margin:0 0 1rem}
label{display:block;font-weight:600;margin-bottom:.35rem}
input[type=password]{width:100%;font:600 1.35rem Fredoka,sans-serif;letter-spacing:.12em;color:inherit;padding:.6rem .9rem;border:3px solid #2b1b3d;border-radius:14px;background:#fff}
input::placeholder{letter-spacing:0;font-weight:400;color:#6f6380}
button{width:100%;margin-top:.9rem;font:400 1.5rem/1 Bagel,sans-serif;color:#2b1b3d;background:#ff9a2e;border:3px solid #2b1b3d;border-radius:16px;padding:.8rem;cursor:pointer;box-shadow:0 5px 0 #2b1b3d}
button:hover{background:#ffab4d}button:active{transform:translateY(4px);box-shadow:0 1px 0 #2b1b3d}
:focus-visible{outline:4px solid #1583a6;outline-offset:3px}
.err{background:#ffe1e4;border:2px solid #b3243f;color:#7d1329;border-radius:12px;padding:.55rem .8rem;margin:.8rem 0 0}
@media (max-width:640px){body{align-items:start;padding-top:max(1.5rem,6vh);background-position:68% bottom}}
@media (max-height:480px){h1{font-size:2rem;margin-bottom:.7rem}form{padding:1rem}form p{display:none}}
</style></head><body><main>
<h1><small>Cian &amp; Sarah</small>The Great Goose Rescue</h1>
<form method="post" action="/login">
<p>${o.room ? `You are invited to room <strong>${esc(o.room)}</strong>. Say the magic word to join in.` : 'This pond is private. Say the magic word to come in.'}</p>
<label for="passcode">Passcode</label>
<input id="passcode" name="passcode" type="password" required autofocus autocomplete="current-password" autocapitalize="none" spellcheck="false" maxlength="100"${o.error ? ' aria-invalid="true" aria-describedby="err"' : ''}>
<input type="hidden" name="next" value="${esc(o.next)}">
${o.error ? `<div class="err" id="err" role="alert">${esc(o.error)}</div>` : ''}
<button type="submit">Enter</button>
</form></main></body></html>`;
}
