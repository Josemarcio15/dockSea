#!/usr/bin/env bash
# ============================================================
# DockSea — Instalador / Atualizador (Linux .deb)
# Uso:  curl -fsSL https://raw.githubusercontent.com/Josemarcio15/dockSea/dev/install.sh | bash
# ============================================================
set -euo pipefail

REPO="Josemarcio15/dockSea"
API="https://api.github.com/repos/${REPO}/releases"
TMP_DEB=""

# ── Cores ───────────────────────────────────────────────────
RESET="\033[0m"
BOLD="\033[1m"
GREEN="\033[32m"
CYAN="\033[36m"
YELLOW="\033[33m"
RED="\033[31m"

info()    { printf "${CYAN}${BOLD}[dockSea]${RESET} %s\n" "$*"; }
success() { printf "${GREEN}${BOLD}✓${RESET} %s\n" "$*"; }
warn()    { printf "${YELLOW}${BOLD}⚠${RESET}  %s\n" "$*"; }
error()   { printf "${RED}${BOLD}✗ Erro:${RESET} %s\n" "$*" >&2; exit 1; }

cleanup() {
    if [[ -n "$TMP_DEB" && -f "$TMP_DEB" ]]; then
        rm -f "$TMP_DEB"
    fi
}
trap cleanup EXIT

check_deps() {
    for cmd in curl dpkg; do
        command -v "$cmd" &>/dev/null || error "Dependência não encontrada: '$cmd'. Instale e tente novamente."
    done
}

detect_arch() {
    case "$(uname -m)" in
        x86_64|amd64) echo "amd64" ;;
        aarch64|arm64) echo "arm64" ;;
        *) uname -m ;;
    esac
}

parse_release() {
    local json="$1"
    local arch="$2"

    if command -v python3 &>/dev/null; then
        python3 - "$arch" <<'PY' <<< "$json"
import json, sys, re

arch = sys.argv[1].lower()
aliases = {
    "amd64": ("amd64", "x86_64", "x64"),
    "arm64": ("arm64", "aarch64"),
}
want = aliases.get(arch, (arch,))
other = tuple(a for k, vals in aliases.items() if k != arch for a in vals)

def parse_ver(tag):
    t = tag.strip().lstrip("vV")
    main, _, pre = t.partition("-")
    nums = [int(x) if x.isdigit() else 0 for x in main.split(".")[:3]]
    while len(nums) < 3:
        nums.append(0)
    stage = 4
    stage_num = 0
    if pre:
        p = pre.lower()
        m = re.match(r"([a-z]+)[.\-]?(\d*)", p)
        if m:
            lbl, num = m.group(1), m.group(2)
            stage_num = int(num) if num.isdigit() else 0
            stage = {"alpha": 1, "a": 1, "beta": 2, "b": 2, "rc": 3}.get(lbl, 0)
    return (tuple(nums), stage, stage_num)

def pick_deb(assets):
    generic = None
    for a in assets:
        name = a.get("name", "").lower()
        if not name.endswith(".deb"):
            continue
        if any(w in name for w in want):
            return a
        if generic is None and not any(o in name for o in other):
            generic = a
    return generic

releases = json.load(sys.stdin)
best_r = None
best_a = None
for r in releases:
    if r.get("draft"):
        continue
    a = pick_deb(r.get("assets") or [])
    if not a:
        continue
    if best_r is None or parse_ver(r.get("tag_name", "")) > parse_ver(best_r.get("tag_name", "")):
        best_r, best_a = r, a

if best_r and best_a:
    digest = best_a.get("digest") or ""
    if digest.startswith("sha256:"):
        digest = digest[len("sha256:"):]
    else:
        digest = ""
    print(best_r.get("tag_name", ""))
    print(best_a.get("browser_download_url", ""))
    print(best_a.get("name", "docksea_latest.deb"))
    print(digest)
PY
    elif command -v jq &>/dev/null; then
        printf '%s' "$json" | jq -r --arg arch "$arch" '
            [ .[] | select(.draft | not) | . as $r |
              (.assets | map(select(.name | ascii_downcase | endswith(".deb")))) as $debs |
              (($debs | map(select(.name | ascii_downcase | contains($arch)))) + $debs) | first as $a |
              select($a != null) |
              { tag: $r.tag_name, url: $a.browser_download_url, name: $a.name, digest: (($a.digest // "") | ltrimstr("sha256:")) }
            ] | first | if . then "\(.tag)\n\(.url)\n\(.name)\n\(.digest)" else "" end
        '
    else
        error "É necessário 'python3' ou 'jq' para consultar a release com segurança."
    fi
}

fetch_release() {
    local arch
    arch="$(detect_arch)"
    info "Buscando versão mais recente para Linux (${arch}) em github.com/${REPO} ..."

    local response
    response=$(curl -fsSL -H "Accept: application/vnd.github+json" -H "User-Agent: docksea-installer" "$API") \
        || error "Falha ao consultar a API do GitHub. Verifique sua conexão."

    local parsed
    parsed="$(parse_release "$response" "$arch")"

    TAG=$(printf '%s\n' "$parsed" | sed -n '1p')
    DEB_URL=$(printf '%s\n' "$parsed" | sed -n '2p')
    DEB_NAME=$(printf '%s\n' "$parsed" | sed -n '3p')
    DEB_SHA256=$(printf '%s\n' "$parsed" | sed -n '4p')

    [[ -z "$TAG" || -z "$DEB_URL" ]] && error "Nenhum pacote .deb compatível (${arch}) encontrado nas releases publicadas."
    success "Última versão: ${TAG}"
}

download_deb() {
    local safe_name
    safe_name="$(basename "$DEB_NAME" | tr -cd 'A-Za-z0-9._-')"
    [[ -z "$safe_name" ]] && safe_name="docksea_latest.deb"
    TMP_DEB="$(mktemp -t "docksea-XXXXXX-${safe_name}")"
    chmod 644 "$TMP_DEB"

    info "Baixando ${safe_name} ..."
    curl -fL --retry 3 --retry-delay 2 --progress-bar "$DEB_URL" -o "$TMP_DEB" \
        || error "Falha no download. Tente novamente."
    success "Download concluído."

    if [[ -n "$DEB_SHA256" ]] && command -v sha256sum &>/dev/null; then
        info "Verificando integridade (SHA256)..."
        local actual
        actual="$(sha256sum "$TMP_DEB" | awk '{print $1}')"
        if [[ "${actual,,}" != "${DEB_SHA256,,}" ]]; then
            error "Checksum SHA256 não confere (esperado ${DEB_SHA256}, obtido ${actual})."
        fi
        success "Integridade verificada."
    fi
}

elevate_cmd() {
    if [ "${EUID:-$(id -u)}" -eq 0 ]; then
        DEBIAN_FRONTEND=noninteractive "$@"
    elif command -v sudo &>/dev/null; then
        sudo env DEBIAN_FRONTEND=noninteractive "$@"
    elif command -v pkexec &>/dev/null; then
        pkexec env DEBIAN_FRONTEND=noninteractive "$@"
    else
        error "Necessário permissões de root para instalar o pacote .deb."
    fi
}

install_deb() {
    info "Instalando pacote .deb..."
    if command -v apt-get &>/dev/null; then
        elevate_cmd apt-get install -y --allow-downgrades "$TMP_DEB" || {
            warn "Tentando corrigir dependências ausentes..."
            elevate_cmd apt-get install -f -y
        }
    else
        elevate_cmd dpkg -i "$TMP_DEB" || {
            if command -v apt-get &>/dev/null; then
                elevate_cmd apt-get install -f -y
            fi
        }
    fi

    success "DockSea ${TAG} instalado com sucesso! 🚀"
    info "Você já pode abrir o DockSea pelo menu de aplicativos ou executando 'DockSea'."
}

main() {
    check_deps
    fetch_release
    download_deb
    install_deb
}

main
