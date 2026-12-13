package images

import (
	"context"
	"net/http"
	"strings"
	"time"
)

// Resultados possíveis de CheckRemoteImage.
const (
	RemoteImageFound    = "found"
	RemoteImageNotFound = "not_found"
	RemoteImageUnknown  = "unknown"
)

// CheckRemoteImage verifica se a imagem existe no Docker Hub (sem baixar).
// Retorna "found", "not_found" ou "unknown" (registry privado/outro host ou falha de rede).
// Imagens pessoais compiladas localmente normalmente retornam "not_found".
func (s *ImageService) CheckRemoteImage(imageName string) string {
	namespace, repo, tag, ok := parseDockerHubImage(imageName)
	if !ok {
		return RemoteImageUnknown
	}

	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()

	url := "https://hub.docker.com/v2/repositories/" + namespace + "/" + repo + "/tags/" + tag + "/"
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return RemoteImageUnknown
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return RemoteImageUnknown
	}
	defer resp.Body.Close()

	switch resp.StatusCode {
	case http.StatusOK:
		return RemoteImageFound
	case http.StatusNotFound:
		return RemoteImageNotFound
	default:
		return RemoteImageUnknown
	}
}

// parseDockerHubImage separa namespace/repo:tag. ok=false se a imagem aponta
// para outro registry (ex.: ghcr.io/x/y, localhost:5000/y) ou for inválida.
func parseDockerHubImage(name string) (namespace, repo, tag string, ok bool) {
	name = strings.TrimSpace(name)
	if name == "" || strings.Contains(name, "@") {
		return "", "", "", false
	}

	tag = "latest"
	slash := strings.LastIndex(name, "/")
	if colon := strings.LastIndex(name, ":"); colon > slash {
		tag = name[colon+1:]
		name = name[:colon]
	}
	if tag == "" || name == "" {
		return "", "", "", false
	}

	parts := strings.Split(name, "/")
	if len(parts) > 1 {
		first := parts[0]
		if strings.ContainsAny(first, ".:") || first == "localhost" {
			return "", "", "", false
		}
	}
	switch len(parts) {
	case 1:
		return "library", parts[0], tag, true
	case 2:
		return parts[0], parts[1], tag, true
	default:
		return "", "", "", false
	}
}
