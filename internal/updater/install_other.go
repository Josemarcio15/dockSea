//go:build !linux && !windows

package updater

import (
	"errors"
	"os"
	"os/exec"
	"time"
)

func isSupported() bool {
	return false
}

func unsupportedError() error {
	return errors.New("auto-update disponível apenas no Linux (Debian/Ubuntu) e Windows")
}

func (s *UpdaterService) installPlatform(_ *ghRelease, _ *ghAsset) (*InstallResult, error) {
	return nil, unsupportedError()
}

func (s *UpdaterService) Restart() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	cmd := exec.Command(exe, os.Args[1:]...)
	cmd.SysProcAttr = detachedSysProcAttr()
	if err := cmd.Start(); err != nil {
		return err
	}
	go func() {
		time.Sleep(300 * time.Millisecond)
		os.Exit(0)
	}()
	return nil
}
