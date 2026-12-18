param([switch]$Test)
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    npm.cmd run bootstrap
    if ($LASTEXITCODE -ne 0) { throw "Bootstrap failed" }
    if ($Test) {
        npm.cmd run setup:browsers
        if ($LASTEXITCODE -ne 0) { throw "Browser installation failed" }
        npm.cmd test
        if ($LASTEXITCODE -ne 0) { throw "Tests failed" }
    }
} finally {
    Pop-Location
}
