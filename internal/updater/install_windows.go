//go:build windows

package updater

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

func isSupported() bool {
	return true
}

func unsupportedError() error {
	return errors.New("auto-update não suportado neste ambiente")
}

// installPlatform baixa o instalador NSIS *-installer.exe (com fallback curl.exe),
// verifica o SHA256 e dispara um script PowerShell desacoplado que aguarda o DockSea
// encerrar, solicita elevação UAC (-Verb RunAs) para rodar o instalador e reinicia o app.
func (s *UpdaterService) installPlatform(release *ghRelease, asset *ghAsset) (*InstallResult, error) {
	manualCmd := manualInstallCommand("windows")

	dir, err := os.MkdirTemp("", "docksea-update-")
	if err != nil {
		return nil, fmt.Errorf("não foi possível criar pasta temporária: %w", err)
	}

	exePath := filepath.Join(dir, sanitizeName(asset.Name))
	sum, err := s.downloadWithWindowsFallback(asset.URL, exePath, asset.Size)
	if err != nil {
		_ = os.RemoveAll(dir)
		return &InstallResult{
			ManualCommand: manualCmd,
			Message:       fmt.Sprintf("Falha ao baixar o instalador: %v", err),
		}, nil
	}

	expected, err := s.expectedChecksum(release, asset)
	if err != nil {
		_ = os.RemoveAll(dir)
		return nil, err
	}
	if expected != "" && !strings.EqualFold(expected, sum) {
		_ = os.RemoveAll(dir)
		return nil, fmt.Errorf("checksum não confere (esperado %s, obtido %s); download descartado", expected, sum)
	}

	appExe, _ := os.Executable()
	if err := launchWindowsInstallerHelper(dir, exePath, appExe, os.Getpid()); err != nil {
		fallback, ferr := saveFallback(exePath, asset.Name)
		_ = os.RemoveAll(dir)
		if ferr != nil {
			return nil, fmt.Errorf("falha ao iniciar instalador: %v (e não foi possível salvar em Downloads: %v)", err, ferr)
		}
		return &InstallResult{
			FallbackPath:  fallback,
			ManualCommand: manualCmd,
			Message:       fmt.Sprintf("Não foi possível iniciar o instalador automaticamente: %v", err),
		}, nil
	}

	// Agenda o encerramento para que o NSIS consiga sobrescrever o executável em uso.
	go func() {
		time.Sleep(1200 * time.Millisecond)
		os.Exit(0)
	}()

	return &InstallResult{
		Success:       true,
		WillRestart:   true,
		ManualCommand: manualCmd,
		Message:       "O DockSea será fechado para concluir a atualização (confirme a janela UAC do Windows).",
	}, nil
}

func (s *UpdaterService) downloadWithWindowsFallback(rawURL, dst string, size int64) (string, error) {
	sum, err := s.download(rawURL, dst, size)
	if err == nil {
		return sum, nil
	}
	if verr := validateDownloadURL(rawURL); verr != nil {
		return "", verr
	}
	if curl, lookErr := exec.LookPath("curl.exe"); lookErr == nil {
		cmd := exec.Command(curl, "-fL", "--retry", "3", "--retry-delay", "2", "-o", dst, rawURL)
		if out, cerr := cmd.CombinedOutput(); cerr == nil {
			if size > 0 {
				if st, serr := os.Stat(dst); serr == nil && st.Size() != size {
					return "", fmt.Errorf("download incompleto via curl.exe (%d de %d bytes)", st.Size(), size)
				}
			}
			return fileSHA256(dst)
		} else {
			err = fmt.Errorf("%w (curl.exe falhou: %s)", err, strings.TrimSpace(string(out)))
		}
	}
	return "", err
}

func launchWindowsInstallerHelper(dir, installerPath, restartExe string, waitPid int) error {
	psExe := findPowerShell()
	if psExe == "" {
		return errors.New("PowerShell não encontrado no sistema")
	}

	scriptPath := filepath.Join(dir, "docksea-update-helper.ps1")
	// Script recebe todos os caminhos via parâmetros tipados para evitar injeção.
	script := `param(
    [int]$WaitPid,
    [string]$InstallerPath,
    [string]$RestartPath,
    [string]$WorkDir
)
$ErrorActionPreference = 'Continue'

try {
    if ($WaitPid -gt 0) {
        $deadline = (Get-Date).AddSeconds(30)
        while ((Get-Process -Id $WaitPid -ErrorAction SilentlyContinue) -and (Get-Date) -lt $deadline) {
            Start-Sleep -Milliseconds 300
        }
    }

    $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    try {
        if ($isAdmin) {
            $proc = Start-Process -FilePath $InstallerPath -Wait -PassThru
        } else {
            $proc = Start-Process -FilePath $InstallerPath -Verb RunAs -Wait -PassThru
        }
    } catch {
        # Usuário cancelou UAC (ERROR_CANCELLED / 1223) ou falha de elevação.
        if ($RestartPath -and (Test-Path $RestartPath)) {
            Start-Process -FilePath $RestartPath | Out-Null
        }
        exit 1
    }

    if ($proc -and $proc.ExitCode -eq 0 -and $RestartPath -and (Test-Path $RestartPath)) {
        Start-Process -FilePath $RestartPath | Out-Null
    }
} finally {
    Start-Sleep -Seconds 2
    if ($WorkDir -and (Test-Path $WorkDir)) {
        Remove-Item -Path $WorkDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}
`
	if err := os.WriteFile(scriptPath, []byte(script), 0o600); err != nil {
		return err
	}

	cmd := exec.Command(
		psExe,
		"-NoProfile",
		"-ExecutionPolicy", "Bypass",
		"-WindowStyle", "Hidden",
		"-File", scriptPath,
		"-WaitPid", strconv.Itoa(waitPid),
		"-InstallerPath", installerPath,
		"-RestartPath", restartExe,
		"-WorkDir", dir,
	)
	cmd.SysProcAttr = detachedSysProcAttr()
	return cmd.Start()
}

func findPowerShell() string {
	for _, name := range []string{"pwsh.exe", "powershell.exe"} {
		if path, err := exec.LookPath(name); err == nil {
			return path
		}
	}
	return ""
}

// Restart launches the application again and exits the current process.
func (s *UpdaterService) Restart() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	cmd := exec.Command(exe, os.Args[1:]...)
	cmd.SysProcAttr = detachedSysProcAttr()
	if err := cmd.Start(); err != nil {
		return fmt.Errorf("não foi possível reiniciar: %w", err)
	}
	go func() {
		time.Sleep(300 * time.Millisecond)
		os.Exit(0)
	}()
	return nil
}
