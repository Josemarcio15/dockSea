package updater

import (
	"strings"
	"testing"
)

func TestFindAssetLinux(t *testing.T) {
	assets := []ghAsset{
		{Name: "DockSea_1.0.0_linux_arm64.deb"},
		{Name: "DockSea_1.0.0_linux_amd64.deb"},
		{Name: "DockSea_1.0.0_linux_amd64.deb.sha256"},
		{Name: "DockSea_1.0.0_windows_amd64-installer.exe"},
	}

	if a := findAsset(assets, "linux", "amd64"); a == nil || a.Name != "DockSea_1.0.0_linux_amd64.deb" {
		t.Fatalf("expected amd64 .deb, got %+v", a)
	}
	if a := findAsset(assets, "linux", "arm64"); a == nil || a.Name != "DockSea_1.0.0_linux_arm64.deb" {
		t.Fatalf("expected arm64 .deb, got %+v", a)
	}
	if a := findAsset(assets, "linux", "386"); a != nil {
		t.Fatalf("expected nil for unmatched arch, got %+v", a)
	}
}

func TestFindAssetWindows(t *testing.T) {
	assets := []ghAsset{
		{Name: "DockSea_1.0.0_windows_amd64.exe"},
		{Name: "DockSea_1.0.0_windows_amd64-installer.exe.sig"},
		{Name: "DockSea_1.0.0_windows_amd64-installer.exe"},
		{Name: "DockSea_1.0.0_windows_arm64-installer.exe"},
		{Name: "DockSea_1.0.0_linux_amd64.deb"},
	}

	if a := findAsset(assets, "windows", "amd64"); a == nil || a.Name != "DockSea_1.0.0_windows_amd64-installer.exe" {
		t.Fatalf("expected amd64 installer .exe, got %+v", a)
	}
	if a := findAsset(assets, "windows", "arm64"); a == nil || a.Name != "DockSea_1.0.0_windows_arm64-installer.exe" {
		t.Fatalf("expected arm64 installer .exe, got %+v", a)
	}
	if a := findAsset(assets, "darwin", "arm64"); a != nil {
		t.Fatalf("expected nil for unsupported OS, got %+v", a)
	}
}

func TestFindAssetGenericFallback(t *testing.T) {
	assets := []ghAsset{
		{Name: "DockSea_1.0.0.deb"},
		{Name: "DockSea_1.0.0-installer.exe"},
	}
	if a := findAsset(assets, "linux", "amd64"); a == nil || a.Name != "DockSea_1.0.0.deb" {
		t.Fatalf("expected generic .deb, got %+v", a)
	}
	if a := findAsset(assets, "windows", "amd64"); a == nil || a.Name != "DockSea_1.0.0-installer.exe" {
		t.Fatalf("expected generic installer .exe, got %+v", a)
	}
}

func TestSelectBestRelease(t *testing.T) {
	releases := []ghRelease{
		{
			TagName: "v9.9.9",
			Draft:   true,
			Assets:  []ghAsset{{Name: "DockSea_9.9.9_windows_amd64-installer.exe"}},
		},
		{
			TagName: "v0.0.23-alpha",
			Assets:  []ghAsset{{Name: "DockSea_0.0.23-alpha_linux_amd64.deb"}},
		},
		{
			TagName: "v0.0.22-alpha",
			Assets: []ghAsset{
				{Name: "DockSea_0.0.22-alpha_linux_amd64.deb"},
				{Name: "DockSea_0.0.22-alpha_windows_amd64-installer.exe"},
			},
		},
		{
			TagName: "v0.0.21-alpha",
			Assets: []ghAsset{
				{Name: "DockSea_0.0.21-alpha_linux_amd64.deb"},
				{Name: "DockSea_0.0.21-alpha_windows_amd64-installer.exe"},
			},
		},
	}

	linRel, linAsset := selectBestRelease(releases, "linux", "amd64")
	if linRel == nil || linRel.TagName != "v0.0.23-alpha" || linAsset.Name != "DockSea_0.0.23-alpha_linux_amd64.deb" {
		t.Fatalf("linux unexpected: rel=%+v asset=%+v", linRel, linAsset)
	}

	winRel, winAsset := selectBestRelease(releases, "windows", "amd64")
	if winRel == nil || winRel.TagName != "v0.0.22-alpha" || winAsset.Name != "DockSea_0.0.22-alpha_windows_amd64-installer.exe" {
		t.Fatalf("windows unexpected: rel=%+v asset=%+v", winRel, winAsset)
	}
}

func TestValidateDownloadURL(t *testing.T) {
	valid := []string{
		"https://github.com/Josemarcio15/dockSea/releases/download/v0.0.22-alpha/DockSea.deb",
		"https://objects.githubusercontent.com/some/path",
		"https://release-assets.githubusercontent.com/some/path",
	}
	for _, u := range valid {
		if err := validateDownloadURL(u); err != nil {
			t.Errorf("expected valid URL %q, got error: %v", u, err)
		}
	}

	invalid := []string{
		"http://github.com/Josemarcio15/dockSea/releases/download/v0.0.22-alpha/DockSea.deb",
		"https://evil.example.com/DockSea.deb",
		"https://github.com.evil.com/DockSea.deb",
		"file:///tmp/DockSea.deb",
	}
	for _, u := range invalid {
		if err := validateDownloadURL(u); err == nil {
			t.Errorf("expected error for invalid URL %q, got nil", u)
		}
	}
}

func TestSanitizeName(t *testing.T) {
	cases := []struct {
		in, want string
	}{
		{"DockSea_1.0.0_linux_amd64.deb", "DockSea_1.0.0_linux_amd64.deb"},
		{"../../evil;rm.deb", "evil_rm.deb"},
		{"file name (1).exe", "file_name__1_.exe"},
	}
	for _, c := range cases {
		if got := sanitizeName(c.in); got != c.want {
			t.Errorf("sanitizeName(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}

func TestManualInstallCommand(t *testing.T) {
	if cmd := manualInstallCommand("linux"); !strings.HasPrefix(cmd, "curl ") || !strings.Contains(cmd, "install.sh") {
		t.Errorf("unexpected linux manual command: %q", cmd)
	}
	if cmd := manualInstallCommand("windows"); !strings.HasPrefix(cmd, "irm ") || !strings.Contains(cmd, "install.ps1") {
		t.Errorf("unexpected windows manual command: %q", cmd)
	}
	if cmd := manualInstallCommand("darwin"); cmd != "" {
		t.Errorf("expected empty command for darwin, got %q", cmd)
	}
}
