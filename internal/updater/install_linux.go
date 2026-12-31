//go:build linux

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
	_, err := exec.LookPath("dpkg")
	return err == nil
}

func unsupportedError() error {
	return errors.New("dpkg não encontrado; auto-update automático disponível apenas em Linux baseado em Debian/Ubuntu")
}

func (s *UpdaterService) installPlatform(release *ghRelease, asset *ghAsset) (*InstallResult, error) {
	dir, err := os.MkdirTemp("", "docksea-update-")
	if err != nil {
		return nil, fmt.Errorf("não foi possível criar pasta temporária: %w", err)
	}
	defer os.RemoveAll(dir)
	// apt roda o download como usuário _apt; precisa conseguir ler o arquivo.
	_ = os.Chmod(dir, 0o755)

	debPath := filepath.Join(dir, sanitizeName(asset.Name))
	sum, err := s.downloadWithCurlFallback(asset.URL, debPath, asset.Size)
	if err != nil {
		return nil, err
	}
	_ = os.Chmod(debPath, 0o644)

	expected, err := s.expectedChecksum(release, asset)
	if err != nil {
		return nil, err
	}
	if expected != "" && !strings.EqualFold(expected, sum) {
		return nil, fmt.Errorf("checksum não confere (esperado %s, obtido %s); download descartado", expected, sum)
	}

	installErr, cancelled, noPolkit := runPkexecInstall(debPath)
	if installErr == nil {
		return &InstallResult{
			Success: true,
			Message: "Atualização instalada. Reinicie o DockSea para usar a nova versão.",
		}, nil
	}
	if cancelled {
		return &InstallResult{
			Cancelled: true,
			Message:   "Autenticação cancelada.",
		}, nil
	}

	if noPolkit {
		if termErr := runTerminalSudoInstall(debPath); termErr == nil {
			return &InstallResult{
				Success: true,
				Message: "Atualização instalada. Reinicie o DockSea para usar a nova versão.",
			}, nil
		} else {
			installErr = fmt.Errorf("%v; fallback via terminal falhou: %v", installErr, termErr)
		}
	}

	// Plano B: guarda o pacote em ~/Downloads para instalação manual.
	fallback, ferr := saveFallback(debPath, asset.Name)
	if ferr != nil {
		return nil, fmt.Errorf("falha na instalação: %v (e não foi possível salvar o pacote: %v)", installErr, ferr)
	}
	return &InstallResult{
		FallbackPath:  fallback,
		ManualCommand: manualInstallCommand("linux"),
		Message:       fmt.Sprintf("Instalação automática falhou: %v", installErr),
	}, nil
}

func (s *UpdaterService) downloadWithCurlFallback(rawURL, dst string, size int64) (string, error) {
	sum, err := s.download(rawURL, dst, size)
	if err == nil {
		return sum, nil
	}
	curl, lookErr := exec.LookPath("curl")
	if lookErr != nil {
		return "", err
	}
	if verr := validateDownloadURL(rawURL); verr != nil {
		return "", verr
	}
	cmd := exec.Command(curl, "-fL", "--retry", "3", "--retry-delay", "2", "-o", dst, rawURL)
	if out, cerr := cmd.CombinedOutput(); cerr != nil {
		return "", fmt.Errorf("%w (fallback curl também falhou: %s)", err, strings.TrimSpace(string(out)))
	}
	if size > 0 {
		if st, serr := os.Stat(dst); serr == nil && st.Size() != size {
			return "", fmt.Errorf("download incompleto via curl (%d de %d bytes)", st.Size(), size)
		}
	}
	return fileSHA256(dst)
}

// Restart launches the (new) binary and quits the current process.
func (s *UpdaterService) Restart() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	// Após o dpkg substituir o arquivo, /proc/self/exe aponta para "(deleted)".
	exe = strings.TrimSuffix(exe, " (deleted)")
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

// runPkexecInstall returns (err, cancelled, noPolkitAgent).
func runPkexecInstall(debPath string) (error, bool, bool) {
	pkexec, err := exec.LookPath("pkexec")
	if err != nil {
		return errors.New("pkexec não encontrado (instale o policykit-1)"), false, true
	}
	envBin, _ := exec.LookPath("env")
	var installCmd []string
	if apt, err := exec.LookPath("apt-get"); err == nil {
		installCmd = []string{apt, "install", "-y", "--allow-downgrades", debPath}
	} else if dpkg, err := exec.LookPath("dpkg"); err == nil {
		installCmd = []string{dpkg, "-i", debPath}
	} else {
		return errors.New("apt-get/dpkg não encontrados; sistema não baseado em Debian"), false, false
	}

	var args []string
	if envBin != "" {
		// pkexec limpa variáveis de ambiente; usar env preserva DEBIAN_FRONTEND.
		args = append([]string{envBin, "DEBIAN_FRONTEND=noninteractive"}, installCmd...)
	} else {
		args = installCmd
	}

	cmd := exec.Command(pkexec, args...)
	out, err := cmd.CombinedOutput()
	if err == nil {
		return nil, false, false
	}
	var exitErr *exec.ExitError
	if errors.As(err, &exitErr) {
		switch exitErr.ExitCode() {
		case 126:
			return errors.New("autenticação cancelada"), true, false
		case 127:
			return errors.New("não foi possível autenticar (nenhum agente polkit disponível?)"), false, true
		}
	}
	msg := strings.TrimSpace(string(out))
	if lines := strings.Split(msg, "\n"); len(lines) > 20 {
		msg = strings.Join(lines[len(lines)-20:], "\n")
	}
	if msg == "" {
		msg = err.Error()
	}
	return errors.New(msg), false, false
}

// runTerminalSudoInstall opens an available terminal emulator running sudo to install the .deb.
func runTerminalSudoInstall(debPath string) error {
	if _, err := exec.LookPath("sudo"); err != nil {
		return errors.New("sudo não encontrado")
	}
	tmpDir := filepath.Dir(debPath)
	statusFile := filepath.Join(tmpDir, "install.status")
	scriptPath := filepath.Join(tmpDir, "docksea-install.sh")

	// Script usa apenas argumentos posicionais ($1, $2) para evitar injeção de shell.
	script := `#!/usr/bin/env bash
DEB="$1"
STATUS_FILE="$2"
echo "[DockSea] Instalando atualização: $DEB"
if command -v apt-get >/dev/null 2>&1; then
  sudo apt-get install -y --allow-downgrades "$DEB"
  RC=$?
  if [ "$RC" -ne 0 ]; then
    echo "[DockSea] Tentando corrigir dependências..."
    sudo apt-get install -f -y
    RC=$?
  fi
else
  sudo dpkg -i "$DEB"
  RC=$?
fi
echo "$RC" > "$STATUS_FILE"
if [ "$RC" -eq 0 ]; then
  echo "[DockSea] Atualização instalada com sucesso!"
else
  echo "[DockSea] Falha na instalação (código $RC)."
fi
sleep 1
`
	if err := os.WriteFile(scriptPath, []byte(script), 0o700); err != nil {
		return err
	}

	candidates := []struct {
		bin  string
		args []string
	}{
		{"x-terminal-emulator", []string{"-e", "bash", scriptPath, debPath, statusFile}},
		{"gnome-terminal", []string{"--wait", "--", "bash", scriptPath, debPath, statusFile}},
		{"konsole", []string{"-e", "bash", scriptPath, debPath, statusFile}},
		{"xfce4-terminal", []string{"--disable-server", "-x", "bash", scriptPath, debPath, statusFile}},
		{"kitty", []string{"bash", scriptPath, debPath, statusFile}},
		{"alacritty", []string{"-e", "bash", scriptPath, debPath, statusFile}},
		{"xterm", []string{"-e", "bash", scriptPath, debPath, statusFile}},
	}

	var termBin string
	var termArgs []string
	for _, c := range candidates {
		if path, err := exec.LookPath(c.bin); err == nil {
			termBin = path
			termArgs = c.args
			break
		}
	}
	if termBin == "" {
		return errors.New("nenhum emulador de terminal encontrado para solicitar senha via sudo")
	}

	cmd := exec.Command(termBin, termArgs...)
	if err := cmd.Run(); err != nil {
		return err
	}
	raw, err := os.ReadFile(statusFile)
	if err != nil {
		return errors.New("instalação não confirmada (terminal fechado antes de concluir)")
	}
	code, err := strconv.Atoi(strings.TrimSpace(string(raw)))
	if err != nil || code != 0 {
		return fmt.Errorf("instalação retornou código %s", strings.TrimSpace(string(raw)))
	}
	return nil
}
