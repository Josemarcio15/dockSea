package theme

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
)

//go:embed default_theme.json
var DefaultThemeJson []byte

//go:embed light_theme.json
var LightThemeJson []byte

// EnsureDefaultThemeFile escreve os temas predefinidos "default.json" e "light.json" na pasta ~/Documents/DockSea/themes
// e injeta novas chaves/rotas em arquivos existentes sem sobrescrever customizações do usuário.
func EnsureDefaultThemeFile(themesDir string) error {
	if err := os.MkdirAll(themesDir, 0755); err != nil {
		return fmt.Errorf("falha ao criar pasta de temas: %w", err)
	}

	if err := ensureMergedThemeFile(filepath.Join(themesDir, "default.json"), DefaultThemeJson); err != nil {
		return err
	}
	if err := ensureMergedThemeFile(filepath.Join(themesDir, "light.json"), LightThemeJson); err != nil {
		return err
	}
	return nil
}

func ensureMergedThemeFile(filePath string, embedded []byte) error {
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		if err := os.WriteFile(filePath, embedded, 0644); err != nil {
			return fmt.Errorf("falha ao gravar %s: %w", filepath.Base(filePath), err)
		}
		return nil
	}

	existingBytes, err := os.ReadFile(filePath)
	if err != nil {
		return nil // não bloqueia inicialização se houver erro de leitura
	}

	var existingMap, embeddedMap map[string]any
	if err := json.Unmarshal(existingBytes, &existingMap); err != nil {
		return nil
	}
	if err := json.Unmarshal(embedded, &embeddedMap); err != nil {
		return nil
	}

	if mergeThemeMaps(existingMap, embeddedMap) {
		mergedBytes, err := json.MarshalIndent(existingMap, "", "  ")
		if err == nil {
			_ = os.WriteFile(filePath, mergedBytes, 0644)
		}
	}
	return nil
}

// mergeThemeMaps injeta chaves de src que ainda não existem em dst, preservando valores existentes.
func mergeThemeMaps(dst, src map[string]any) bool {
	changed := false
	for k, srcVal := range src {
		dstVal, exists := dst[k]
		if !exists {
			dst[k] = srcVal
			changed = true
			continue
		}
		srcSub, srcIsMap := srcVal.(map[string]any)
		dstSub, dstIsMap := dstVal.(map[string]any)
		if srcIsMap && dstIsMap {
			if mergeThemeMaps(dstSub, srcSub) {
				changed = true
			}
		}
	}
	return changed
}
