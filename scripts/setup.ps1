# Install all LeetSync dependencies
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "Installing shared package..."
Set-Location "$Root\shared"
npm install

Write-Host "Installing frontend..."
Set-Location "$Root\frontend"
npm install

Write-Host "Installing extension..."
Set-Location "$Root\extension"
npm install

Write-Host "Installing backend Python dependencies..."
Set-Location "$Root\backend"
python -m pip install -r requirements.txt

Write-Host "Setup complete."
