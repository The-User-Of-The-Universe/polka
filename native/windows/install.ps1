param([Parameter(Mandatory=$true)][ValidatePattern('^[a-p]{32}$')][string]$ExtensionId)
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
    if ($old.path -ne $exe -or "$($old.allowed_origins)" -ne "chrome-extension://$ExtensionId/") {
        throw 'The existing host belongs to a different extension.'
    }
}
foreach ($folder in @((Split-Path $base -Parent),$base)) {
    if (!(Test-Path -LiteralPath $folder)) { New-Item -ItemType Directory -Path $folder | Out-Null }
    if ((Get-Item -LiteralPath $folder).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected redirect' }
}
foreach ($file in @($exe,$manifest)) {
    if ((Test-Path -LiteralPath $file) -and (Get-Item -LiteralPath $file).LinkType) { throw 'Unexpected link' }
}
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /optimize+ /target:exe /reference:System.Web.Extensions.dll "/out:$exe" (Join-Path $PSScriptRoot 'PolkaExplorer.cs')
if ($LASTEXITCODE) { throw 'Build failed' }
$json = @{
    name='io.polka.explorer'
    type='stdio'
    description='Open a local folder in Windows Explorer'
    path=$exe
    allowed_origins=@("chrome-extension://$ExtensionId/")
} | ConvertTo-Json
[IO.File]::WriteAllText($manifest,$json,[Text.UTF8Encoding]::new($false))
if (!(Test-Path -LiteralPath $reg)) {New-Item -Path $reg -Force | Out-Null}
Set-Item -LiteralPath $reg -Value $manifest
if ((Get-Item -LiteralPath $reg).GetValue('') -ne $manifest) {throw 'Registration failed'}
Write-Output "Installed $exe for $ExtensionId"
