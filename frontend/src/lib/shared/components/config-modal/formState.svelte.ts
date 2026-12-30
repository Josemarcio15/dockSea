import type {
  PortMapping,
  EnvVar,
  VolumeMapping,
} from "./types";
import { parseProfileToState, parseConfigToState, configToToml, buildSavePayload } from "./utils";

export function createConfigModalState(
  getSavedConfigs: () => any[],
  onSaveProfileCallback: (profile: any) => void,
) {
  let image = $state("");
  let containerName = $state("");
  let projectName = $state("");
  let ports = $state<PortMapping[]>([]);
  let envs = $state<EnvVar[]>([]);
  let volumes = $state<VolumeMapping[]>([]);
  let network = $state("");
  let restartPolicy = $state("");
  let commands = $state<string[]>([]);
  let description = $state("");
  let profileName = $state("");

  let loadedProfileId = $state<string | null>(null);
  let loadedProfileName = $state("");
  let isModified = $state(false);
  let jsonEditor = $state("");
  let jsonMessage = $state("");
  let jsonIsValid = $state(false);
  let editorTab = $state<"fields" | "json">("fields");

  function getEditorConfig() {
    return {
      name: profileName,
      image,
      containerName,
      projectName,
      ports: ports.length
        ? ports.map((p) => ({ port: p.external, "port-intern": p.internal }))
        : [{ port: "", "port-intern": "" }],
      envs,
      volumes: volumes.length ? volumes : [{ host: "", container: "" }],
      network,
      restartPolicy,
      commands: commands.length ? commands : [""],
      description,
    };
  }

  function syncJsonEditor() {
    jsonEditor = configToToml(getEditorConfig());
    jsonMessage = "";
  }

  async function copyJson() {
    await navigator.clipboard.writeText(jsonEditor);
    jsonMessage = "Config copiada.";
  }

  function applyJson() {
    const { valid, state } = parseConfigToState(jsonEditor);
    if (!valid) {
      jsonIsValid = false;
      jsonMessage = "Config inválida (TOML). Verifique a estrutura antes de aplicar.";
      return;
    }
    containerName = state.containerName || "";
    projectName = state.projectName || "";
    image = state.image || "";
    network = state.network || "";
    restartPolicy = state.restartPolicy || "";
    description = state.description || "";
    profileName = state.profileName || profileName;
    ports = state.ports || [];
    envs = state.envs || [];
    volumes = state.volumes || [];
    commands = state.commands || [""];

    const match = getSavedConfigs().find((s) => s.name === profileName);
    loadedProfileId = match?.id || null;
    loadedProfileName = match?.name || "";
    isModified = true;
    jsonIsValid = true;
    jsonMessage = "Config aplicada ao formulário.";
  }

  function handleJsonChange(value: string) {
    jsonEditor = value;
    isModified = true;
    applyJson();
  }

  function loadExample() {
    jsonEditor = configToToml({
      name: "meu-perfil",
      image: "nginx:latest",
      containerName: "meu-container",
      projectName: "meu-projeto",
      ports: [{ port: "8080", "port-intern": "80" }],
      envs: [{ name: "APP_ENV", value: "production" }],
      volumes: [{ host: "./data", container: "/app/data" }],
      network: "app-network",
      restartPolicy: "unless-stopped",
      commands: ["nginx -g 'daemon off;'"],
      description: "Exemplo de configuração Docker",
    });
    applyJson();
    editorTab = "json";
  }

  let hasEmptyVolume = $derived(
    volumes.some(
      (v) =>
        (v.host.trim() && !v.container.trim()) ||
        (!v.host.trim() && v.container.trim()),
    ),
  );

  function suggestUniqueName(rawName: string): string {
    const trimmed = rawName.trim();
    if (!trimmed) return "";
    const existing = new Set(
      getSavedConfigs()
        .filter((c) => c.id !== loadedProfileId)
        .map((c) => (c.name || "").trim().toLowerCase()),
    );
    if (!existing.has(trimmed.toLowerCase())) return trimmed;
    const base = trimmed.replace(/\(\d+\)$/, "").trim();
    let n = 2;
    while (existing.has(`${base}(${n})`.toLowerCase())) {
      n++;
    }
    return `${base}(${n})`;
  }

  let nameAlreadyExists = $derived(
    profileName.trim() !== "" &&
      getSavedConfigs().some(
        (c) =>
          (c.name || "").trim().toLowerCase() === profileName.trim().toLowerCase() &&
          c.id !== loadedProfileId,
      ),
  );

  let suggestedProfileName = $derived(
    nameAlreadyExists ? suggestUniqueName(profileName) : "",
  );

  let isNameChanged = $derived(
    loadedProfileId !== null && profileName !== loadedProfileName,
  );

  let saveDisabled = $derived(
    profileName.trim() === "" ||
      image.trim() === "" ||
      nameAlreadyExists ||
      hasEmptyVolume,
  );

  function loadProfile(cfg: any) {
    const s = parseProfileToState(cfg);
    image = s.image || "";
    containerName = s.containerName || "";
    projectName = s.projectName || "";
    network = s.network || "";
    restartPolicy = s.restartPolicy || "no";
    description = s.description || "";
    profileName = s.profileName || "";
    loadedProfileId = cfg.id;
    loadedProfileName = cfg.name || "";
    commands = s.commands || [""];
    ports = s.ports || [];
    envs = s.envs || [];
    volumes = s.volumes || [];
    isModified = false;
    syncJsonEditor();
  }

  function createNewProfile() {
    loadedProfileId = null;
    loadedProfileName = "";
    profileName = "";
    containerName = "";
    projectName = "";
    ports = [];
    envs = [];
    volumes = [];
    network = "";
    restartPolicy = "";
    commands = [""];
    description = "";
    jsonEditor = "";
    jsonMessage = "Novo perfil pronto para edição.";
    isModified = true;
    editorTab = "fields";
  }

  function triggerSave() {
    const payload = buildSavePayload({
      profileName,
      containerName,
      projectName,
      image,
      ports,
      envs,
      volumes,
      network,
      restartPolicy,
      commands,
      description,
      loadedProfileId,
      isNameChanged,
    });
    onSaveProfileCallback(payload);
    loadedProfileName = profileName;
    isModified = false;
  }

  function saveJsonProfile() {
    applyJson();
    if (!jsonIsValid) return;
    if (saveDisabled) {
      jsonMessage = "Informe um nome de perfil válido antes de salvar.";
      return;
    }
    triggerSave();
    jsonMessage = "Perfil salvo no SQLite.";
  }

  function resetState() {
    loadedProfileId = null;
    loadedProfileName = "";
    isModified = false;
    containerName = "";
    projectName = "";
    ports = [];
    envs = [];
    volumes = [];
    network = "";
    restartPolicy = "";
    commands = [];
    description = "";
    profileName = "";
    jsonEditor = "";
    jsonMessage = "";
    editorTab = "fields";
    image = "";
  }

  function initForImage(img: string) {
    if (img && !image) image = img;
    if (containerName === "" && image) {
      const shortName = image.split(":")[0].split("/").pop() || "app";
      containerName = `${shortName}-container`;
    }
    if (commands.length === 0) {
      commands = [""];
    }
  }

  return {
    get image() { return image; },
    set image(v) { image = v; },
    get containerName() { return containerName; },
    set containerName(v) { containerName = v; },
    get projectName() { return projectName; },
    set projectName(v) { projectName = v; },
    get ports() { return ports; },
    set ports(v) { ports = v; },
    get envs() { return envs; },
    set envs(v) { envs = v; },
    get volumes() { return volumes; },
    set volumes(v) { volumes = v; },
    get network() { return network; },
    set network(v) { network = v; },
    get restartPolicy() { return restartPolicy; },
    set restartPolicy(v) { restartPolicy = v; },
    get commands() { return commands; },
    set commands(v) { commands = v; },
    get description() { return description; },
    set description(v) { description = v; },
    get profileName() { return profileName; },
    set profileName(v) { profileName = v; },
    get loadedProfileId() { return loadedProfileId; },
    get loadedProfileName() { return loadedProfileName; },
    get isModified() { return isModified; },
    set isModified(v) { isModified = v; },
    get jsonEditor() { return jsonEditor; },
    set jsonEditor(v) { jsonEditor = v; },
    get jsonMessage() { return jsonMessage; },
    get jsonIsValid() { return jsonIsValid; },
    get editorTab() { return editorTab; },
    set editorTab(v) { editorTab = v; },
    get hasEmptyVolume() { return hasEmptyVolume; },
    get nameAlreadyExists() { return nameAlreadyExists; },
    get suggestedProfileName() { return suggestedProfileName; },
    get isNameChanged() { return isNameChanged; },
    get saveDisabled() { return saveDisabled; },
    syncJsonEditor,
    copyJson,
    applyJson,
    handleJsonChange,
    loadExample,
    loadProfile,
    createNewProfile,
    triggerSave,
    saveJsonProfile,
    resetState,
    initForImage,
  };
}
