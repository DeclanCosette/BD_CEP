# 全模块冒烟：登录后依次请求各模块的代表性 GET 端点
# 用法：powershell -ExecutionPolicy Bypass -File scripts/smoke-all.ps1 [-User lin.zhiwei]
param(
  [string]$Base = 'http://localhost:3000/api/v1',
  [string]$User = 'lin.zhiwei'
)

$ErrorActionPreference = 'Stop'
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

$login = Invoke-RestMethod -Uri "$Base/auth/dev-login" -Method Post -WebSession $session `
  -ContentType 'application/json' -Body (@{ wecomUserId = $User } | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.accessToken)" }
Write-Host "login ok: $($login.user.name) / $($login.user.role)"

$checks = @(
  @{ m = 'home';          p = '/home/summary' },
  @{ m = 'news';          p = '/news?limit=3' },
  @{ m = 'news';          p = '/news/categories' },
  @{ m = 'albums';        p = '/albums?limit=3' },
  @{ m = 'videos';        p = '/videos?limit=3' },
  @{ m = 'festival';      p = '/festival/current' },
  @{ m = 'docs';          p = '/docs?limit=3' },
  @{ m = 'docs';          p = '/docs/categories' },
  @{ m = 'search';        p = '/search?q=%E5%8D%8A%E5%B2%9B' },
  @{ m = 'search';        p = '/search/hot' },
  @{ m = 'forum';         p = '/forum/posts?limit=3' },
  @{ m = 'kbars';         p = '/kbars' },
  @{ m = 'ceo';           p = '/ceo/messages' },
  @{ m = 'qa';            p = '/qa/questions?limit=3' },
  @{ m = 'resources';     p = '/resources?limit=3' },
  @{ m = 'clubs';         p = '/clubs?limit=3' },
  @{ m = 'polls';         p = '/polls?limit=3' },
  @{ m = 'admin';         p = '/admin/metrics' },
  @{ m = 'admin';         p = '/admin/settings/keys' },
  @{ m = 'admin';         p = '/admin/members?limit=3' },
  @{ m = 'admin';         p = '/admin/audit-logs?limit=3' },
  @{ m = 'cards';         p = '/cards?box=all&limit=3' },
  @{ m = 'care';          p = '/care/overview' },
  @{ m = 'honor';         p = '/honor/periods' },
  @{ m = 'points';        p = '/points/ranking?window=90' },
  @{ m = 'game';          p = '/game/questions' },
  @{ m = 'apps';          p = '/apps' },
  @{ m = 'ai';            p = '/ai/conversations' },
  @{ m = 'notifications'; p = '/notifications?limit=3' },
  @{ m = 'notifications'; p = '/notifications/unread-count' }
)

$ok = 0
$fail = 0
foreach ($c in $checks) {
  $url = "$Base$($c.p)"
  try {
    $null = Invoke-RestMethod -Uri $url -Headers $headers -TimeoutSec 20
    $ok++
    Write-Host ("  OK   {0,-14} {1}" -f $c.m, $c.p) -ForegroundColor Green
  } catch {
    $fail++
    $code = $_.Exception.Response.StatusCode.value__
    $body = ''
    try {
      $sr = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
      $body = $sr.ReadToEnd()
    } catch {}
    if ($body.Length -gt 140) { $body = $body.Substring(0, 140) }
    Write-Host ("  FAIL {0,-14} {1} -> {2} {3}" -f $c.m, $c.p, $code, $body) -ForegroundColor Red
  }
}

Write-Host ""
Write-Host "summary: $ok ok / $fail failed"
if ($fail -gt 0) { exit 1 }
