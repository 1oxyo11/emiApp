param([ValidateSet('demo','live','export','report','stop')] [string]$Action='demo')
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$private=Join-Path $PSScriptRoot 'private'
New-Item -ItemType Directory -Force -Path $private | Out-Null
function Write-LocalReport([string]$kind,[string]$file) {
    $out = & node report.mjs $kind $file
    if ($LASTEXITCODE -ne 0) { throw "Report failed: $kind" }
    $out | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $private "$kind.md")
}
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
if ($Action -eq 'report') {
    $done=0
    foreach ($kind in 'survey','interview','voice') {
        $extension=if($kind -eq 'voice'){'jsonl'}else{'csv'}
        $file=Join-Path $private "$kind.$extension"
        if(Test-Path $file){ Write-LocalReport $kind $file; $done++ }
    }
    if(!$done){throw 'No input. Place survey.csv, interview.csv or voice.jsonl in private.'}
    Write-Host "Reports saved in $private"
    return
}
$adb=Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
if(!(Test-Path $adb)){ $adb=(Get-Command adb -ErrorAction Stop).Source }
if($Action -eq 'export'){
    $lines=& $adb exec-out run-as cn.emi.probe cat files/voice.jsonl
    if($LASTEXITCODE -ne 0 -or !$lines){throw 'No debug app log. Check USB and run one sample.'}
    $tmp=Join-Path $private 'incoming.jsonl'
    $lines | Set-Content -Encoding UTF8 -LiteralPath $tmp
    Write-LocalReport voice $tmp
    Move-Item -LiteralPath $tmp -Destination (Join-Path $private 'voice.jsonl') -Force
    Write-Host "Voice report saved in $private"
    return
}
if($Action -eq 'stop'){ & $adb reverse --remove tcp:8765; return }
& $adb reverse tcp:8765 tcp:8765
if($LASTEXITCODE -ne 0){ throw 'Check USB debugging and select one device.' }
$previous=$env:DASHSCOPE_API_KEY
try {
    if($Action -eq 'demo'){ $env:DASHSCOPE_API_KEY=$null }
    elseif(!$previous){
        $secret=Read-Host 'DashScope API key (hidden; current process only)' -AsSecureString
        $env:DASHSCOPE_API_KEY=[System.Net.NetworkCredential]::new('',$secret).Password
        if(!$env:DASHSCOPE_API_KEY){throw 'Missing key'}
    }
    & node relay.mjs
} finally {
    $env:DASHSCOPE_API_KEY=$previous
    & $adb reverse --remove tcp:8765
}
