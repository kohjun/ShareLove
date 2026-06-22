// 최소 관리자 대시보드 (정적 HTML). /admin 에서 서빙.
// 토큰을 입력하면 client-side 에서 /api/admin/* 를 x-admin-token 헤더로 호출한다.

export const DASHBOARD_HTML = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ShareLove · Admin</title>
<style>
  :root{--brand:#FF2D6F;--ink:#16161d;--muted:#9a9aa8;--line:#ececf2;--bg:#f6f6f9}
  *{box-sizing:border-box} body{margin:0;font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--ink)}
  header{padding:18px 24px;background:#fff;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px}
  h1{font-size:20px;margin:0;color:var(--brand);letter-spacing:-.3px}
  h2{font-size:16px;margin:24px 0 12px}
  .wrap{max-width:1000px;margin:0 auto;padding:24px}
  .token{display:flex;gap:8px}
  input{padding:10px 12px;border:1px solid var(--line);border-radius:10px;font-size:14px}
  button{background:var(--brand);color:#fff;border:0;border-radius:10px;padding:9px 14px;font-weight:700;cursor:pointer}
  button.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}
  .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin:8px 0 8px}
  .card{background:#fff;border-radius:16px;padding:18px;box-shadow:0 4px 14px rgba(27,27,46,.06)}
  .card .label{font-size:13px;color:var(--muted)} .card .value{font-size:26px;font-weight:800;margin-top:6px}
  table{width:100%;border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 4px 14px rgba(27,27,46,.06)}
  th,td{text-align:left;padding:11px 14px;border-bottom:1px solid var(--line);font-size:14px} th{color:var(--muted);font-weight:600}
  .badge{padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700}
  .badge.pending{background:#fff0f5;color:var(--brand)} .badge.reviewed{background:#eeeefb;color:#4747aa} .badge.actioned{background:#eafaef;color:#1f8a4c}
  .muted{color:var(--muted);font-size:13px}
</style>
</head>
<body>
<header>
  <h1>ShareLove · Admin</h1>
  <div class="token">
    <input id="token" type="password" placeholder="ADMIN_API_TOKEN" />
    <button id="loadBtn">불러오기</button>
  </div>
</header>
<div class="wrap">
  <div id="cards" class="cards"></div>
  <h2>위험 유저 신고</h2>
  <table><thead><tr><th>신고 대상</th><th>사유</th><th>상태</th><th>일시</th><th></th></tr></thead><tbody id="reports"></tbody></table>
  <p id="msg" class="muted"></p>
</div>
<script>
  var tokenInput = document.getElementById('token');
  tokenInput.value = sessionStorage.getItem('sl_admin_token') || '';

  function api(path, opts) {
    opts = opts || {};
    var headers = Object.assign({ 'x-admin-token': tokenInput.value }, opts.headers || {});
    return fetch('/api/admin' + path, Object.assign({}, opts, { headers: headers }))
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (b) { return { ok: r.ok, status: r.status, body: b }; }); });
  }
  function card(label, value) { return '<div class="card"><div class="label">' + label + '</div><div class="value">' + value + '</div></div>'; }
  function pct(n) { return (n * 100).toFixed(1) + '%'; }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }

  function load() {
    sessionStorage.setItem('sl_admin_token', tokenInput.value);
    var msg = document.getElementById('msg'); msg.textContent = '';
    api('/stats').then(function (s) {
      if (!s.ok) { msg.textContent = '통계 로드 실패 (' + s.status + ') — 토큰을 확인하세요.'; return; }
      var d = s.body.data;
      document.getElementById('cards').innerHTML = [
        card('전체 유저', d.totalUsers),
        card('프리미엄', d.premiumUsers + ' (' + pct(d.premiumConversionRate) + ')'),
        card('오늘 알림 발송', d.notificationsToday),
        card('매칭 성사율', pct(d.matches.matchRate)),
        card('매칭 성사/전체', d.matches.matched + ' / ' + d.matches.total),
        card('대기 신고', d.pendingReports)
      ].join('');
    });
    api('/reports').then(function (r) {
      var tb = document.getElementById('reports');
      if (!r.ok) { tb.innerHTML = ''; return; }
      tb.innerHTML = r.body.data.map(function (x) {
        var actions = x.status === 'pending'
          ? '<button class="ghost" data-id="' + x.id + '" data-status="reviewed">검토</button> <button data-id="' + x.id + '" data-status="actioned">조치</button>'
          : '';
        var reported = x.reportedId ? x.reportedId.slice(0, 8) + '…' : '삭제된 계정';
        return '<tr><td>' + esc(reported) + '</td><td>' + esc(x.reason) + '</td><td><span class="badge ' + x.status + '">' + x.status + '</span></td><td class="muted">' + new Date(x.createdAt).toLocaleString() + '</td><td>' + actions + '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="muted">신고 없음</td></tr>';
    });
  }

  function resolve(id, status) {
    api('/reports/' + id + '/resolve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: status }) }).then(load);
  }

  document.getElementById('loadBtn').addEventListener('click', load);
  document.getElementById('reports').addEventListener('click', function (e) {
    var b = e.target;
    if (b && b.tagName === 'BUTTON' && b.getAttribute('data-id')) {
      resolve(b.getAttribute('data-id'), b.getAttribute('data-status'));
    }
  });
  if (tokenInput.value) load();
</script>
</body>
</html>`;
