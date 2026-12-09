/* 유튜브 영상: [data-yt] 를 누르면 화면 가운데 큰 창으로 재생 (누르기 전에는 유튜브에 아무것도 안 불러옴) */
(function () {
  const st = document.createElement('style');
  st.textContent = `.ytm{position:fixed;inset:0;z-index:99999;background:rgba(8,9,12,.82);display:flex;align-items:center;justify-content:center;padding:2vw;animation:ytf .18s ease-out}
.ytm .ytb{position:relative;width:min(96vw,calc(86vh*16/9));aspect-ratio:16/9;background:#000;border-radius:16px;overflow:hidden;box-shadow:0 20px 70px rgba(0,0,0,.6)}
.ytm iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.ytm .ytx{position:absolute;top:-46px;right:0;background:#fff;color:#111;border:0;border-radius:999px;padding:8px 14px;font:700 13px system-ui,sans-serif;cursor:pointer}
@media(max-width:700px){.ytm .ytx{top:-42px}}
.ytend{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:20px;background:rgba(10,11,14,.82);color:#fff;animation:ytf .5s ease-out}
.ytend b{font-size:clamp(18px,2.6vw,28px);letter-spacing:-.02em}
.ytend span{font-size:14px;opacity:.8}
.ytend .row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:4px}
.ytend a,.ytend button{font:800 15px system-ui,sans-serif;border:0;border-radius:999px;padding:13px 22px;cursor:pointer;text-decoration:none}
.ytend a{background:linear-gradient(120deg,#f7b98f,#c9b8f5);color:#1a1208}
.ytend button{background:rgba(255,255,255,.16);color:#fff}
@keyframes ytf{from{opacity:0}to{opacity:1}}
.ytcard{position:relative;display:block;width:100%;padding:0;border:0;border-radius:16px;overflow:hidden;cursor:pointer;background:#000;aspect-ratio:16/9;text-align:left;font:inherit;color:#fff}
.ytcard img{width:100%;height:100%;object-fit:cover;display:block;opacity:.85;transition:opacity .2s,transform .3s}
.ytcard:hover img{opacity:1;transform:scale(1.02)}
.ytcard .ytp{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:76px;height:54px;border-radius:15px;background:#ff0033;display:grid;place-items:center;box-shadow:0 6px 24px rgba(0,0,0,.45)}
.ytcard .ytp:after{content:"";border-left:20px solid #fff;border-top:12px solid transparent;border-bottom:12px solid transparent;margin-left:5px}
.ytcard .ytl{position:absolute;left:14px;bottom:12px;right:14px;font-weight:800;font-size:15px;text-shadow:0 2px 10px rgba(0,0,0,.8)}`;
  document.head.appendChild(st);
  function close() { const m = document.querySelector('.ytm'); if (m) m.remove(); }
  function open(id) {
    close();
    const m = document.createElement('div'); m.className = 'ytm'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', '사용 영상');
    m.innerHTML = '<div class="ytb"><button class="ytx" type="button">✕ 닫기</button><iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&enablejsapi=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="사용 영상"></iframe></div>';
    m.addEventListener('click', e => { if (e.target === m || e.target.classList.contains('ytx')) close(); });
    document.body.appendChild(m);
  }
  const BOOK = 'https://yuidlaser.netlify.app';
  // 영상이 끝나면(플레이어 상태 0) 그 자리에 예약 버튼을 부드럽게 띄움
  document.addEventListener('load', e => {
    const f = e.target; if (!f || f.tagName !== 'IFRAME' || !/youtube/.test(f.src)) return;
    try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch (_) { }
  }, true);
  window.addEventListener('message', e => {
    if (e.origin !== 'https://www.youtube-nocookie.com' && e.origin !== 'https://www.youtube.com') return;
    let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (_) { return; }
    if (!d) return;
    const ended = (d.event === 'onStateChange' && d.info === 0) || (d.event === 'infoDelivery' && d.info && d.info.playerState === 0);
    if (!ended) return;
    const fr = [...document.querySelectorAll('iframe')].find(x => x.contentWindow === e.source); if (!fr) return;
    const box = fr.parentElement; if (box.querySelector('.ytend')) return;
    const o = document.createElement('div'); o.className = 'ytend';
    o.innerHTML = '<b>영상 끝! 이제 레이저를 예약해 볼까요?</b><span>파일이 준비됐다면 바로 예약할 수 있어요.</span><div class="row"><a href="' + BOOK + '" target="_blank" rel="noopener">📅 레이저 예약하러 가기</a><button type="button">↻ 다시 보기</button></div>';
    o.querySelector('button').onclick = () => { o.remove(); fr.src = fr.src; };
    box.appendChild(o);
  });
  document.addEventListener('click', e => { const b = e.target.closest('[data-yt]'); if (b) { e.preventDefault(); if (b.dataset.inline) { const w = document.createElement('div'); w.className = 'ytcard'; w.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + b.dataset.yt + '?autoplay=1&rel=0&enablejsapi=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="사용 영상" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>'; w.style.cursor = 'default'; b.replaceWith(w); } else open(b.dataset.yt); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
})();
