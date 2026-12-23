# Compile the installer with a test entry point and an in-memory registry.
$ErrorActionPreference = 'Stop'
$build = (Resolve-Path "$PSScriptRoot\..\..\build\helper").Path
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
& $compiler /nologo /target:exe /main:Fixture /reference:System.Web.Extensions.dll /reference:System.Windows.Forms.dll "/resource:$build\PolkaExplorer.exe,PolkaExplorer.exe" "/out:$build\SetupTest.exe" "$PSScriptRoot\Setup.cs" "$PSScriptRoot\Fixture.cs"
if ($LASTEXITCODE) { throw 'Test build failed' }
& "$build\SetupTest.exe" $build
if ($LASTEXITCODE) { throw 'Setup test failed' }
node "$PSScriptRoot\test.cjs" "$build\PolkaExplorer.exe"
if ($LASTEXITCODE) { throw 'Host test failed' }
