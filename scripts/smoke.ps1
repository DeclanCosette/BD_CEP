# 本地冒烟：登录 → 首页 → 新闻列表 → 搜索
# 用法：powershell -ExecutionPolicy Bypass -File scripts/smoke.ps1
param(
  [string]$Base = 'http://localhost:3000/api/v1',
  [string]$User = 'lin.zhiwei'
)

$ErrorActionPreference = 'Stop'
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

Write-Host "[1/4] dev-login $User"
$login = Invoke-RestMethod -Uri "$Base/auth/dev-login" -Method Post -WebSession $session `
  -ContentType 'application/json' -Body (@{ wecomUserId = $User } | ConvertTo-Json)
$token = $login.accessToken
$headers = @{ Authorization = "Bearer $token" }
Write-Host "    ok: $($login.user.name) / $($login.user.role)"

Write-Host "[2/4] GET /me"
$me = Invoke-RestMethod -Uri "$Base/me" -Headers $headers
Write-Host "    permissions: $($me.permissions.Count)"

Write-Host "[3/4] GET /home/summary"
$homeSummary = Invoke-RestMethod -Uri "$Base/home/summary" -Headers $headers
Write-Host "    feed: $($homeSummary.feed.Count) / degraded: $($homeSummary.degraded -join ',')"

Write-Host "[4/4] GET /news?limit=5"
$news = Invoke-RestMethod -Uri "$Base/news?limit=5" -Headers $headers
Write-Host "    items: $($news.items.Count) nextCursor: $($news.nextCursor)"

Write-Host "smoke done"
