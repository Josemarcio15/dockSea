import { parse as parseToml, stringify as stringifyToml } from "smol-toml";
import type { PortMapping, EnvVar, VolumeMapping, ConfigFormState } from "./types";
import { emptyConfigTemplate, getDefaultContainerPath } from "./types";

export function parseProfileToState(cfg: any): Partial<ConfigFormState> {
  const commands = cfg.command ? cfg.command.split(" && ") : [""];

  // Parse ports "host:container host2:container2"
  const ports: PortMapping[] = [];
  if (cfg.ports) {
    for (const entry of cfg.ports.split(/\s+/)) {
      const parts = entry.split(":");
      if (parts.length === 2) {
        ports.push({ external: parts[0], internal: parts[1] });
      }
    }
  }

  // Parse ENVs
  const envs: EnvVar[] = [];
  if (cfg.env) {
    const rawEnv = cfg.env.trim();
    const hasNewline = rawEnv.includes("\n");
    const tokens = rawEnv.split(/\s+/);
    const isLegacySpaceSeparated =
      !hasNewline && tokens.length > 1 && tokens.every((t: string) => t.includes("="));

    if (isLegacySpaceSeparated) {
      for (const entry of tokens) {
        const idx = entry.indexOf("=");
        if (idx > 0) envs.push({ name: entry.substring(0, idx), value: entry.substring(idx + 1) });
      }
    } else {
      for (const line of rawEnv.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const idx = trimmed.indexOf("=");
        if (idx > 0) envs.push({ name: trimmed.substring(0, idx).trim(), value: trimmed.substring(idx + 1) });
      }
    }
  }

  // Parse volumes "host:container host2:container2"
  const volumes: VolumeMapping[] = [];
  if (cfg.volumes) {
    for (const entry of cfg.volumes.split(/\s+/)) {
      const parts = entry.split(":");
      if (parts.length === 2) {
        volumes.push({ host: parts[0], container: parts[1] });
      } else if (entry) {
        volumes.push({ host: entry, container: "" });
      }
    }
  }

  return {
    image: cfg.image || "",
    containerName: cfg.containerName || "",
    projectName: cfg.projectName || "",
    network: cfg.network || "",
    restartPolicy: cfg.restartPolicy || "no",
    description: cfg.description || "",
    profileName: cfg.name || "",
    commands,
    ports,
    envs,
    volumes,
  };
}

/**
 * Bloco comentado (ignorado no parse) que serve de referência para quem edita
 * à mão ou para uma IA preencher a config corretamente. Dois exemplos por campo.
 */
export const TOML_GUIDE = `
# ============================================================
# GUIA DE PREENCHIMENTO (apenas referência, tudo comentado)
# Linhas com # são ignoradas. Mantenha as chaves acima e
# preencha os valores seguindo os exemplos abaixo.
# ============================================================
#
# --- Campos com um único valor (1 exemplo) ---
#
# name          = nome do perfil, único
#   ex.: name = "nginx-producao"
#
# image         = imagem Docker no formato nome:tag (sem tag = latest)
#   ex.: image = "nginx:1.27"
#   (imagem pessoal compilada no Builder: image = "meu-app:latest")
#
# containerName = nome do container criado
#   ex.: containerName = "site-principal"
#
# projectName   = agrupa containers do mesmo projeto (pode ficar vazio)
#   ex.: projectName = "meu-site"
#
# network       = rede Docker (criada automaticamente se não existir)
#   ex.: network = "app-network"
#
# restartPolicy = um de: "no", "always", "unless-stopped", "on-failure"
#   ex.: restartPolicy = "unless-stopped"
#
# description   = observação livre
#   ex.: description = "Servidor web de produção"
#
# --- Campos com vários itens (3 exemplos) ---
#
# commands      = lista de comandos, executados em sequência (substitui o CMD da imagem)
#   ex.: commands = [
#          "apk add --no-cache curl",
#          "mkdir -p /app/logs",
#          "nginx -g 'daemon off;'",
#        ]
#
# [envs]        = variáveis de ambiente, uma por linha: NOME = "valor"
#   ex.: APP_ENV = "production"
#        POSTGRES_PASSWORD = "troque-esta-senha"
#        TZ = "America/Cuiaba"
#
# [[ports]]     = uma seção por porta. port = porta no host, port-intern = porta no container
#   ex.: [[ports]]
#        port = "8080"
#        port-intern = "80"
#
#        [[ports]]
#        port = "443"
#        port-intern = "443"
#
#        [[ports]]
#        port = "5432"
#        port-intern = "5432"
#
# [[volumes]]   = uma seção por volume. host = pasta ou nome de volume, container = caminho no container
#   ex.: [[volumes]]
#        host = "./data"
#        container = "/usr/share/nginx/html"
#
#        [[volumes]]
#        host = "pgdata"
#        container = "/var/lib/postgresql/data"
#
#        [[volumes]]
#        host = "/var/log/app"
#        container = "/app/logs"
#
# Dicas:
#  - Todos os valores são texto entre aspas, inclusive as portas.
#  - Para não usar portas, volumes ou envs, remova a seção correspondente.
#  - Não use o mesmo nome de variável duas vezes em [envs].
#  - Ao preencher os dados, favor apagar os comentários.
`;

export function configToToml(cfg: {
  name: string;
  image: string;
  containerName: string;
  projectName: string;
  network: string;
  restartPolicy: string;
  commands: string[];
  description: string;
  ports: { port: string; "port-intern": string }[];
  envs: EnvVar[];
  volumes: VolumeMapping[];
}): string {
  const envs: Record<string, string> = {};
  for (const e of cfg.envs) {
    if (e.name.trim()) envs[e.name.trim()] = e.value;
  }
  return (
    stringifyToml({
    name: cfg.name,
    image: cfg.image,
    containerName: cfg.containerName,
    projectName: cfg.projectName,
    network: cfg.network,
    restartPolicy: cfg.restartPolicy,
    commands: cfg.commands,
    description: cfg.description,
    envs,
    ports: cfg.ports,
    volumes: cfg.volumes,
    }) + TOML_GUIDE
  );
}

export function parseConfigToState(text: string): { state: Partial<ConfigFormState>; valid: boolean } {
  try {
    const parsed: any = parseToml(text);
    const cfg: any = { ...emptyConfigTemplate, ...(parsed.config || parsed) };
    const rawEnvs = cfg.envs;
    const envList: any[] = Array.isArray(rawEnvs)
      ? rawEnvs
      : rawEnvs && typeof rawEnvs === "object"
        ? Object.entries(rawEnvs).map(([name, value]) => ({ name, value }))
        : [];
    return {
      valid: true,
      state: {
        containerName: cfg.containerName || "",
        projectName: cfg.projectName || "",
        image: cfg.image || "",
        network: cfg.network || "",
        restartPolicy: cfg.restartPolicy || "",
        description: cfg.description || "",
        profileName: cfg.name || "",
        ports: (Array.isArray(cfg.ports) ? cfg.ports : []).map((p: any) => ({
          external: String(p.port ?? p.external ?? ""),
          internal: String(p["port-intern"] ?? p.internal ?? ""),
        })),
        envs: envList.map((e: any) => ({
          name: String(e.name ?? ""),
          value: String(e.value ?? ""),
        })),
        volumes: (Array.isArray(cfg.volumes) ? cfg.volumes : []).map((v: any) => ({
          host: v.host ?? "",
          container: v.container ?? "",
        })),
        commands: Array.isArray(cfg.commands)
          ? cfg.commands.map((c: any) => String(c ?? ""))
          : [""],
      },
    };
  } catch {
    return { valid: false, state: {} };
  }
}

export function buildSavePayload(
  state: {
    profileName: string;
    containerName: string;
    projectName: string;
    image: string;
    ports: PortMapping[];
    envs: EnvVar[];
    volumes: VolumeMapping[];
    network: string;
    restartPolicy: string;
    commands: string[];
    description: string;
    loadedProfileId: string | null;
    isNameChanged: boolean;
  },
) {
  const portsStr = state.ports.map((p) => `${p.external}:${p.internal}`).join(" ");
  const envStr = state.envs
    .filter((e) => e.name.trim() !== "")
    .map((e) => `${e.name}=${e.value}`)
    .join("\n");
  const volStr = state.volumes
    .filter((v) => v.host.trim() && v.container.trim())
    .map((v) => `${v.host}:${v.container || getDefaultContainerPath(state.image)}`)
    .join(" ");
  const commandStr = state.commands.filter((c) => c.trim() !== "").join(" && ");

  return {
    id: state.isNameChanged ? null : state.loadedProfileId,
    name: state.profileName,
    containerName: state.containerName,
    projectName: state.projectName,
    image: state.image,
    ports: portsStr || null,
    env: envStr || null,
    volumes: volStr || null,
    network: state.network || null,
    restartPolicy: state.restartPolicy,
    command: commandStr || null,
    description: state.description || null,
  };
}
