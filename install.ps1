# ============================================================
# DockSea — Instalador / Atualizador (Windows .exe)
# Uso:  irm https://raw.githubusercontent.com/Josemarcio15/dockSea/dev/install.ps1 | iex
# ============================================================
param(
    [int]$WaitPid = 0,
    [string]$RestartPath = "",
    [switch]$Silent
)

$ErrorActionPreference = 'Stop'

$Repo = "Josemarcio15/dockSea"
$Api = "https://api.github.com/repos/$Repo/releases"
$TrustedHosts = @("github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com", "codeload.github.com")

function Write-Step {
    param([string]$Message)
    Write-Host "[dockSea] " -ForegroundColor Cyan -NoNewline
    Write-Host $Message
}

function Write-Success {
    param([string]$Message)
    Write-Host "[dockSea] " -ForegroundColor Green -NoNewline
    Write-Host $Message -ForegroundColor Green
}

function Parse-Version {
    param([string]$Tag)
    $clean = ($Tag.Trim() -replace '^[vV]', '')
    $parts = $clean -split '-', 2
    $nums = @(0, 0, 0)
    $mainParts = $parts[0] -split '\.'
    for ($i = 0; $i -lt [Math]::Min(3, $mainParts.Count); $i++) {
        $n = 0
        if ([int]::TryParse($mainParts[$i], [ref]$n)) { $nums[$i] = $n }
    }
    $stage = 4
    $stageNum = 0
    if ($parts.Count -gt 1) {
        $pre = $parts[1].ToLower()
        if ($pre -match '^([a-z]+)[.\-]?(\d*)$') {
            $lbl = $Matches[1]
            if ($Matches[2]) { $stageNum = [int]$Matches[2] }
            switch ($lbl) {
                { $_ -in @("alpha", "a") } { $stage = 1 }
                { $_ -in @("beta", "b") }  { $stage = 2 }
                "rc"                       { $stage = 3 }
                default                    { $stage = 0 }
            }
        }
    }
    return [pscustomobject]@{
        Major = $nums[0]; Minor = $nums[1]; Patch = $nums[2]; Stage = $stage; StageNum = $stageNum
    }
}

function Compare-Versions {
    param([string]$A, [string]$B)
    $pa = Parse-Version $A
    $pb = Parse-Version $B
    foreach ($field in @("Major", "Minor", "Patch", "Stage", "StageNum")) {
        if ($pa.$field -ne $pb.$field) {
            return $pa.$field - $pb.$field
        }
    }
    return 0
}

function Get-ArchAliases {
    $arch = $env:PROCESSOR_ARCHITECTURE
    if ($env:PROCESSOR_ARCHITEW6432) { $arch = $env:PROCESSOR_ARCHITEW6432 }
    switch ($arch.ToUpper()) {
        "ARM64" { return @("arm64", "aarch64") }
        default { return @("amd64", "x86_64", "x64") }
    }
}

function Select-WindowsAsset {
    param($Assets)
    $want = Get-ArchAliases
    $other = if ($want -contains "arm64") { @("amd64", "x86_64", "x64") } else { @("arm64", "aarch64") }

    foreach ($suffix in @("-installer.exe", ".exe")) {
        $generic = $null
        foreach ($a in $Assets) {
            $name = $a.name.ToLower()
            if ($name.EndsWith(".sig")) { continue }
            if (-not $name.EndsWith($suffix)) { continue }
            if ($want | Where-Object { $name.Contains($_) }) { return $a }
            if (-not $generic -and -not ($other | Where-Object { $name.Contains($_) })) {
                $generic = $a
            }
        }
        if ($generic) { return $generic }
    }
    return $null
}

function Assert-TrustedUrl {
    param([string]$Url)
    $uri = [Uri]$Url
    if ($uri.Scheme -ne "https" -or ($TrustedHosts -notcontains $uri.Host.ToLower())) {
        throw "URL de download nao confiavel: $Url"
    }
}

Write-Step "Consultando versao mais recente em github.com/$Repo..."
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

try {
    $releases = Invoke-RestMethod -Uri $Api -Headers @{ "Accept" = "application/vnd.github+json"; "User-Agent" = "docksea-installer" }
} catch {
    Write-Host "Erro ao consultar API do GitHub: $_" -ForegroundColor Red
    exit 1
}

if (-not $releases -or $releases.Count -eq 0) {
    Write-Host "Nenhum release encontrado no repositorio." -ForegroundColor Red
    exit 1
}

$bestRelease = $null
$asset = $null
foreach ($r in $releases) {
    if ($r.draft) { continue }
    $candidate = Select-WindowsAsset -Assets $r.assets
    if (-not $candidate) { continue }
    if (-not $bestRelease -or (Compare-Versions -A $r.tag_name -B $bestRelease.tag_name) -gt 0) {
        $bestRelease = $r
        $asset = $candidate
    }
}

if (-not $bestRelease -or -not $asset) {
    Write-Host "Nenhum instalador .exe compativel encontrado nas releases publicadas." -ForegroundColor Yellow
    exit 1
}

$tag = $bestRelease.tag_name
$downloadUrl = $asset.browser_download_url
$fileName = [System.IO.Path]::GetFileName($asset.name) -replace '[^A-Za-z0-9._-]', '_'
if (-not $fileName) { $fileName = "docksea-installer.exe" }
$tempPath = Join-Path $env:TEMP $fileName

Assert-TrustedUrl -Url $downloadUrl
Write-Step "Versao mais recente encontrada: $tag ($fileName)"

try {
    Write-Step "Baixando $fileName..."
    $ProgressPreference = 'SilentlyContinue'
    if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
        & curl.exe -fL --retry 3 --retry-delay 2 --progress-bar $downloadUrl -o $tempPath
        if ($LASTEXITCODE -ne 0) { throw "curl.exe falhou com codigo $LASTEXITCODE" }
    } else {
        Invoke-WebRequest -Uri $downloadUrl -OutFile $tempPath -UseBasicParsing
    }

    if ($asset.digest -and $asset.digest.StartsWith("sha256:")) {
        $expectedHash = $asset.digest.Substring(7).ToLower()
        $actualHash = (Get-FileHash -Path $tempPath -Algorithm SHA256).Hash.ToLower()
        if ($actualHash -ne $expectedHash) {
            throw "Checksum SHA256 nao confere (esperado $expectedHash, obtido $actualHash)."
        }
        Write-Step "Integridade SHA256 verificada."
    }

    if ($WaitPid -gt 0) {
        Write-Step "Aguardando encerramento do DockSea (PID $WaitPid)..."
        $deadline = (Get-Date).AddSeconds(30)
        while ((Get-Process -Id $WaitPid -ErrorAction SilentlyContinue) -and (Get-Date) -lt $deadline) {
            Start-Sleep -Milliseconds 300
        }
    }

    $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    $argList = @()
    if ($Silent) { $argList += "/S" }

    Write-Step "Iniciando instalador..."
    try {
        $startParams = @{ FilePath = $tempPath; Wait = $true; PassThru = $true }
        if ($argList.Count -gt 0) { $startParams.ArgumentList = $argList }
        if (-not $isAdmin) { $startParams.Verb = "RunAs" }
        $proc = Start-Process @startParams
    } catch {
        Write-Host "Instalacao cancelada ou elevacao UAC negada." -ForegroundColor Yellow
        exit 1223
    }

    if ($proc -and $proc.ExitCode -ne 0) {
        Write-Host "Instalador retornou codigo $($proc.ExitCode)." -ForegroundColor Red
        exit $proc.ExitCode
    }

    Write-Success "DockSea $tag instalado com sucesso!"
    if ($RestartPath -and (Test-Path $RestartPath)) {
        Start-Process -FilePath $RestartPath | Out-Null
    }
} finally {
    if ($tempPath -and (Test-Path $tempPath)) {
        Remove-Item $tempPath -Force -ErrorAction SilentlyContinue
    }
}
