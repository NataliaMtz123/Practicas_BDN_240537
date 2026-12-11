param([switch]$CheckServices)
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '../..')
try {
    npm.cmd test
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    python -m unittest discover -s tests -p test_convert_mysql_dump.py -v
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    if ($CheckServices) {
        Invoke-RestMethod http://127.0.0.1:3002/ready
        Invoke-RestMethod http://127.0.0.1:4001/health
    }
} finally {
    Pop-Location
}
