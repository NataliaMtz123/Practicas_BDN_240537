$ErrorActionPreference = 'Continue'
Write-Host '== Node/npm =='; node -v; npm -v
Write-Host '== Pruebas unitarias/contrato =='
npm test
Write-Host '== Health local (si API está arriba) =='
try { Invoke-RestMethod http://localhost:3000/health | ConvertTo-Json -Depth 4 } catch { Write-Warning 'API no disponible en localhost:3000' }
try { Invoke-RestMethod http://localhost:4000/health | ConvertTo-Json -Depth 4 } catch { Write-Warning 'GraphQL no disponible en localhost:4000' }
