/* 유튜브 영상: [data-yt] 를 누르면 화면 가운데 큰 창으로 재생 (누르기 전에는 유튜브에 아무것도 안 불러옴) */
(function () {
  const st = document.createElement('style');
  st.textContent = `.ytm{position:fixed;inset:0;z-index:99999;background:rgba(8,9,12,.82);display:flex;align-items:center;justify-content:center;padding:4vw;animation:ytf .18s ease-out}
.ytm .ytb{position:relative;width:min(1100px,100%);aspect-ratio:16/9;background:#000;border-radius:16px;overflow:hidden;box-shadow:0 20px 70px rgba(0,0,0,.6)}
.ytm iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.ytm .ytx{position:absolute;top:-44px;right:0;background:#fff;color:#111;border:0;border-radius:999px;padding:8px 14px;font:700 13px system-ui,sans-serif;cursor:pointer}
@media(max-width:700px){.ytm .ytx{top:-42px}}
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
    m.innerHTML = '<div class="ytb"><button class="ytx" type="button">✕ 닫기</button><iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="사용 영상"></iframe></div>';
    m.addEventListener('click', e => { if (e.target === m || e.target.classList.contains('ytx')) close(); });
    document.body.appendChild(m);
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-yt]'); if (b) { e.preventDefault(); if (b.dataset.inline) { const w = document.createElement('div'); w.className = 'ytcard'; w.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + b.dataset.yt + '?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="사용 영상" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>'; w.style.cursor = 'default'; b.replaceWith(w); } else open(b.dataset.yt); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
})();
