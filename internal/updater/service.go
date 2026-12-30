// Package updater implements DockSea self-update on Linux (.deb) and Windows (NSIS/irm).
//
// Fluxo: consulta as releases do GitHub, seleciona o asset compatível com o SO e
// arquitetura, valida a URL de download e o SHA256 (digest do asset ou arquivo
// .sha256/SHA256SUMS publicado) e delega a instalação ao arquivo específico da
// plataforma (install_linux.go / install_windows.go).
package updater

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"time"
)

const (
	repoOwner    = "Josemarcio15"
	repoName     = "dockSea"
	scriptBranch = "dev"
	apiURL       = "https://api.github.com/repos/" + repoOwner + "/" + repoName + "/releases"
	rawBaseURL   = "https://raw.githubusercontent.com/" + repoOwner + "/" + repoName + "/" + scriptBranch
)

var trustedDownloadHosts = map[string]bool{
	"github.com":                           true,
	"objects.githubusercontent.com":        true,
	"release-assets.githubusercontent.com": true,
	"codeload.github.com":                  true,
}

// UpdateInfo is returned to the frontend by CheckForUpdates.
type UpdateInfo struct {
	HasUpdate      bool   `json:"hasUpdate"`
	CurrentVersion string `json:"currentVersion"`
	LatestVersion  string `json:"latestVersion"`
	ReleaseNotes   string `json:"releaseNotes"`
	ReleaseURL     string `json:"releaseUrl"`
	PublishedAt    string `json:"publishedAt"`
	AssetName      string `json:"assetName"`
	AssetSize      int64  `json:"assetSize"`
	Supported      bool   `json:"supported"`
	Platform       string `json:"platform"`
	ManualCommand  string `json:"manualCommand"`
}

// InstallResult describes the outcome of InstallUpdate.
type InstallResult struct {
	Success bool `json:"success"`
	// Cancelled is true when the user dismissed the polkit/UAC dialog.
	Cancelled bool `json:"cancelled"`
	// FallbackPath is where the installer/package was saved when automatic install failed.
	FallbackPath string `json:"fallbackPath"`
	// ManualCommand is a platform-appropriate fallback command (curl / irm).
	ManualCommand string `json:"manualCommand"`
	// WillRestart is true when the updater launched an external helper that will close and restart the app.
	WillRestart bool   `json:"willRestart"`
	Message     string `json:"message"`
}

type ghAsset struct {
	Name   string `json:"name"`
	URL    string `json:"browser_download_url"`
	Size   int64  `json:"size"`
	Digest string `json:"digest"`
}

type ghRelease struct {
	TagName     string    `json:"tag_name"`
	Body        string    `json:"body"`
	HTMLURL     string    `json:"html_url"`
	PublishedAt string    `json:"published_at"`
	Draft       bool      `json:"draft"`
	Assets      []ghAsset `json:"assets"`
}

type UpdaterService struct {
	version string
	client  *http.Client

	mu      sync.Mutex
	pending *ghRelease
	asset   *ghAsset
	busy    bool
}

func NewUpdaterService(version string) *UpdaterService {
	return &UpdaterService{
		version: strings.TrimSpace(version),
		client:  &http.Client{Timeout: 10 * time.Minute},
	}
}

// GetVersion returns the running application version.
func (s *UpdaterService) GetVersion() string { return s.version }

// CheckForUpdates queries GitHub for the newest non-draft release that ships a
// compatible asset for the current OS and architecture.
func (s *UpdaterService) CheckForUpdates() (*UpdateInfo, error) {
	info := &UpdateInfo{
		CurrentVersion: s.version,
		ReleaseURL:     "https://github.com/" + repoOwner + "/" + repoName + "/releases",
		Supported:      isSupported(),
		Platform:       runtime.GOOS,
		ManualCommand:  manualInstallCommand(runtime.GOOS),
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, apiURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "DockSea-Updater")

	resp, err := s.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("não foi possível acessar o GitHub: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("GitHub respondeu %s", resp.Status)
	}

	var releases []ghRelease
	if err := json.NewDecoder(resp.Body).Decode(&releases); err != nil {
		return nil, fmt.Errorf("resposta inválida do GitHub: %w", err)
	}

	best, bestAsset := selectBestRelease(releases, runtime.GOOS, runtime.GOARCH)
	if best == nil {
		return info, nil
	}

	info.LatestVersion = strings.TrimPrefix(strings.TrimPrefix(best.TagName, "v"), "V")
	info.ReleaseNotes = strings.TrimSpace(best.Body)
	info.PublishedAt = best.PublishedAt
	info.AssetName = bestAsset.Name
	info.AssetSize = bestAsset.Size
	if best.HTMLURL != "" {
		info.ReleaseURL = best.HTMLURL
	}
	info.HasUpdate = compareVersions(best.TagName, s.version) > 0

	s.mu.Lock()
	s.pending, s.asset = best, bestAsset
	s.mu.Unlock()
	return info, nil
}

// InstallUpdate downloads, verifies and installs the release found by CheckForUpdates.
func (s *UpdaterService) InstallUpdate() (*InstallResult, error) {
	if !isSupported() {
		return nil, unsupportedError()
	}
	s.mu.Lock()
	if s.busy {
		s.mu.Unlock()
		return nil, errors.New("uma atualização já está em andamento")
	}
	release, asset := s.pending, s.asset
	if release == nil || asset == nil {
		s.mu.Unlock()
		return nil, errors.New("verifique se há atualizações antes de instalar")
	}
	s.busy = true
	s.mu.Unlock()
	defer func() { s.mu.Lock(); s.busy = false; s.mu.Unlock() }()

	res, err := s.installPlatform(release, asset)
	if res != nil && res.ManualCommand == "" {
		res.ManualCommand = manualInstallCommand(runtime.GOOS)
	}
	return res, err
}

func selectBestRelease(releases []ghRelease, goos, goarch string) (*ghRelease, *ghAsset) {
	var best *ghRelease
	var bestAsset *ghAsset
	for i := range releases {
		r := &releases[i]
		if r.Draft {
			continue
		}
		a := findAsset(r.Assets, goos, goarch)
		if a == nil {
			continue
		}
		if best == nil || compareVersions(r.TagName, best.TagName) > 0 {
			best, bestAsset = r, a
		}
	}
	return best, bestAsset
}

func manualInstallCommand(goos string) string {
	switch goos {
	case "linux":
		return fmt.Sprintf("curl -fsSL %s/install.sh | bash", rawBaseURL)
	case "windows":
		return fmt.Sprintf("irm %s/install.ps1 | iex", rawBaseURL)
	default:
		return ""
	}
}

func validateDownloadURL(rawURL string) error {
	u, err := url.Parse(rawURL)
	if err != nil {
		return fmt.Errorf("URL de download inválida: %w", err)
	}
	if u.Scheme != "https" {
		return fmt.Errorf("URL de download não usa HTTPS: %s", u.Scheme)
	}
	host := strings.ToLower(u.Hostname())
	if !trustedDownloadHosts[host] {
		return fmt.Errorf("host de download não confiável: %s", host)
	}
	return nil
}

func (s *UpdaterService) download(rawURL, dst string, size int64) (string, error) {
	if err := validateDownloadURL(rawURL); err != nil {
		return "", err
	}
	req, err := http.NewRequest(http.MethodGet, rawURL, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("User-Agent", "DockSea-Updater")
	resp, err := s.client.Do(req)
	if err != nil {
		return "", fmt.Errorf("falha no download: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("falha no download: %s", resp.Status)
	}

	f, err := os.Create(dst)
	if err != nil {
		return "", fmt.Errorf("não foi possível gravar o pacote: %w", err)
	}
	defer f.Close()

	h := sha256.New()
	n, err := io.Copy(io.MultiWriter(f, h), resp.Body)
	if err != nil {
		return "", fmt.Errorf("download interrompido: %w", err)
	}
	if size > 0 && n != size {
		return "", fmt.Errorf("download incompleto (%d de %d bytes)", n, size)
	}
	if err := f.Sync(); err != nil {
		return "", fmt.Errorf("falha ao gravar o pacote: %w", err)
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

func fileSHA256(path string) (string, error) {
	f, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer f.Close()
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

// expectedChecksum prefers GitHub's asset digest, falling back to a published .sha256 file.
func (s *UpdaterService) expectedChecksum(r *ghRelease, a *ghAsset) (string, error) {
	if d, ok := strings.CutPrefix(a.Digest, "sha256:"); ok && d != "" {
		return d, nil
	}
	for _, other := range r.Assets {
		if other.Name != a.Name+".sha256" && !strings.EqualFold(other.Name, "SHA256SUMS") {
			continue
		}
		if err := validateDownloadURL(other.URL); err != nil {
			return "", err
		}
		req, err := http.NewRequest(http.MethodGet, other.URL, nil)
		if err != nil {
			return "", err
		}
		req.Header.Set("User-Agent", "DockSea-Updater")
		resp, err := s.client.Do(req)
		if err != nil {
			return "", fmt.Errorf("falha ao baixar checksum: %w", err)
		}
		body, err := io.ReadAll(io.LimitReader(resp.Body, 64*1024))
		resp.Body.Close()
		if err != nil || resp.StatusCode != http.StatusOK {
			return "", fmt.Errorf("falha ao baixar checksum")
		}
		for _, line := range strings.Split(string(body), "\n") {
			fields := strings.Fields(line)
			if len(fields) == 0 {
				continue
			}
			if len(fields) == 1 || strings.TrimPrefix(fields[len(fields)-1], "*") == a.Name {
				return fields[0], nil
			}
		}
	}
	return "", nil
}

func saveFallback(src, name string) (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(home, "Downloads")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	dst := filepath.Join(dir, sanitizeName(name))
	in, err := os.Open(src)
	if err != nil {
		return "", err
	}
	defer in.Close()
	out, err := os.Create(dst)
	if err != nil {
		return "", err
	}
	defer out.Close()
	if _, err := io.Copy(out, in); err != nil {
		return "", err
	}
	return dst, nil
}

var archAliases = map[string][]string{
	"amd64": {"amd64", "x86_64", "x64"},
	"arm64": {"arm64", "aarch64"},
}

func findAsset(assets []ghAsset, goos, goarch string) *ghAsset {
	switch goos {
	case "linux":
		return findAssetByExt(assets, goarch, ".deb", false)
	case "windows":
		// Prefere o instalador NSIS (*-installer.exe) antes de um .exe portátil.
		if a := findAssetByExt(assets, goarch, "-installer.exe", true); a != nil {
			return a
		}
		return findAssetByExt(assets, goarch, ".exe", true)
	default:
		return nil
	}
}

func findDebAsset(assets []ghAsset) *ghAsset {
	return findAsset(assets, "linux", runtime.GOARCH)
}

func findAssetByExt(assets []ghAsset, goarch, suffix string, ignoreSig bool) *ghAsset {
	aliases := archAliases[goarch]
	if aliases == nil {
		aliases = []string{goarch}
	}
	var generic *ghAsset
	for i := range assets {
		a := &assets[i]
		name := strings.ToLower(a.Name)
		if ignoreSig && strings.HasSuffix(name, ".sig") {
			continue
		}
		if !strings.HasSuffix(name, suffix) {
			continue
		}
		for _, al := range aliases {
			if strings.Contains(name, al) {
				return a
			}
		}
		// Asset sem arquitetura no nome: aceita só se não mencionar outra arch.
		if generic == nil && !mentionsOtherArch(name, goarch) {
			generic = a
		}
	}
	return generic
}

func mentionsOtherArch(name, currentArch string) bool {
	for arch, als := range archAliases {
		if arch == currentArch {
			continue
		}
		for _, al := range als {
			if strings.Contains(name, al) {
				return true
			}
		}
	}
	return false
}

var unsafeChars = regexp.MustCompile(`[^A-Za-z0-9._-]`)

func sanitizeName(name string) string {
	n := unsafeChars.ReplaceAllString(filepath.Base(name), "_")
	if n == "" || n == "." || n == ".." {
		if runtime.GOOS == "windows" {
			return "docksea-update.exe"
		}
		return "docksea-update.deb"
	}
	return n
}
