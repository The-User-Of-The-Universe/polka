# Defaults to Chrome Web Store. Supply -ExtensionId explicitly for unpacked builds.
param([ValidatePattern('^[a-p]{32}$')][string]$ExtensionId='ddehfnejjmnjlnkchaghichgfbjejbap')
$storeOrigin = 'chrome-extension://ddehfnejjmnjlnkchaghichgfbjejbap/'
$origins = @("chrome-extension://$ExtensionId/")
$ErrorActionPreference = 'Stop'
$base = Join-Path $env:LOCALAPPDATA 'Polka\Explorer'
$exe = Join-Path $base 'PolkaExplorer.exe'
$manifest = Join-Path $base 'io.polka.explorer.json'
$reg = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\io.polka.explorer'
if ((Test-Path -LiteralPath $reg) -and (Get-Item -LiteralPath $reg).GetValue('') -ne $manifest) {
    throw 'Another installation is registered.'
}
if (Test-Path -LiteralPath $manifest) {
    $old = Get-Content -LiteralPath $manifest -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($old.path -ne $exe -or $old.name -ne 'io.polka.explorer' -or $old.type -ne 'stdio') {
        throw 'Unexpected helper configuration.'
    }
    foreach ($origin in $old.allowed_origins) {
        if ($origin -cnotmatch '^chrome-extension://[a-p]{32}/$') { throw 'Unexpected extension origin.' }
    }
    if ($origins[0] -ne $storeOrigin -and $old.allowed_origins -notcontains $origins[0] -and
        @($old.allowed_origins | Where-Object { $_ -ne $storeOrigin }).Count -gt 0) {
        throw 'The existing host belongs to a different extension.'
    }
    $origins = @(($origins + @($old.allowed_origins)) | Select-Object -Unique)
}
foreach ($folder in @((Split-Path $base -Parent),$base)) {
    if (!(Test-Path -LiteralPath $folder)) { New-Item -ItemType Directory -Path $folder | Out-Null }
    if ((Get-Item -LiteralPath $folder).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected redirect' }
}
foreach ($file in @($exe,$manifest)) {
    if ((Test-Path -LiteralPath $file) -and (Get-Item -LiteralPath $file).LinkType) { throw 'Unexpected link' }
}
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /optimize+ /target:exe /reference:System.Web.Extensions.dll /reference:System.Drawing.dll /reference:Microsoft.CSharp.dll "/out:$exe" (Join-Path $PSScriptRoot 'PolkaExplorer.cs')
if ($LASTEXITCODE) { throw 'Build failed' }
$json = @{
    name='io.polka.explorer'
    type='stdio'
    description='Open local folders and supported documents'
    path=$exe
    allowed_origins=$origins
} | ConvertTo-Json
[IO.File]::WriteAllText($manifest,$json,[Text.UTF8Encoding]::new($false))
if (!(Test-Path -LiteralPath $reg)) {New-Item -Path $reg -Force | Out-Null}
Set-Item -LiteralPath $reg -Value $manifest
if ((Get-Item -LiteralPath $reg).GetValue('') -ne $manifest) {throw 'Registration failed'}
Write-Output "Installed $exe for $ExtensionId"
