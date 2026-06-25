# Start all LeetSync development services
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "Starting LeetSync backend on :8000..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\backend'; python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

Start-Sleep -Seconds 2

Write-Host "Starting LeetSync frontend on :5173..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm run dev"

Write-Host "LeetSync dev servers starting. Load extension from extension/dist after npm run build."
