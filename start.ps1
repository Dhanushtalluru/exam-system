# Run from the project root (the folder that contains backend and frontend):
#   powershell -ExecutionPolicy Bypass -File .\start.ps1
# It stops any old server still running on the app ports, then starts this copy.
$root = $PSScriptRoot
foreach ($port in 8080, 5173, 5174, 5175) {
  Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Write-Host "Stopping process $($_.OwningProcess) on port $port"; Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
}
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; mvn clean spring-boot:run"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm install; npm run dev"
Write-Host "Backend and frontend are starting in two new windows from $root."
Write-Host "Open http://localhost:5173 once the backend window shows 'Started ExamApplication'."
