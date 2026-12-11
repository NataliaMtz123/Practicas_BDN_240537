param([string]$Out = (Join-Path $HOME 'backups'))
$ErrorActionPreference = 'Stop'
& python (Join-Path $PSScriptRoot 'backup_u3.py') $Out
exit $LASTEXITCODE
