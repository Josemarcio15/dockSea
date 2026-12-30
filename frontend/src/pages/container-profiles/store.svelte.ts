import { t } from "$shared/stores/locale.svelte";
import { triggerRefresh } from "$shared/stores/refresh.svelte";
import { notifySuccess, notifyError } from "$shared/stores/notification.svelte";
import { type DockerImage } from "$lib/domains/images";
import { listNetworks, createNetwork, isValidNetworkName } from "$lib/domains/networks";
import { parseProfileToState } from "$shared/components/config-modal/utils";
import { getDefaultContainerPath } from "$shared/components/config-modal/types";
import * as ContainerService from "../../../bindings/go-walis/internal/containers/containerservice.js";
import * as imagesApi from "../images/api";
import type { VpsServer } from "../images/api";

/** Normaliza o nome da imagem: sem tag vira ":latest". */
export function normalizeImageName(name: string): string {
  const n = (name || "").trim();
  if (!n) return "";
  const lastSlash = n.lastIndexOf("/");
  const lastColon = n.lastIndexOf(":");
  const hasTag = lastColon > lastSlash || n.includes("@");
  return hasTag ? n : `${n}:latest`;
}

/** Converte um perfil salvo no payload esperado por CreateContainer. */
export function profileToCreateInput(cfg: any) {
  const s = parseProfileToState(cfg);
  const image = (cfg.image || "").trim();
  const volumes = (s.volumes || [])
    .filter((v) => v.host.trim() && v.container.trim())
    .map((v) => `${v.host}:${v.container || getDefaultContainerPath(image)}`);
  const command = (s.commands || []).filter((c) => c.trim() !== "").join(" && ");
  return {
    containerName: s.containerName,
    image,
    ports: s.ports,
    envs: s.envs,
    volumes,
    network: s.network,
    restartPolicy: s.restartPolicy,
    projectName: s.projectName,
    command: command || undefined,
  };
}

export function createContainerProfilesStore(
  getServer: () => VpsServer | undefined,
  getProfileId: () => string = () => "default",
) {
  let configs = $state<any[]>([]);
  let groups = $state<{ id: string; name: string; profileId: string }[]>([]);
  let selectedGroupId = $state<string>("all"); // "all" | "ungrouped" | group.id
  let images = $state<DockerImage[]>([]);
  let loading = $state(true);

  // Modal de edição
  let showModal = $state(false);
  let modalProfile = $state<any>(null);
  let modalImage = $state("");

  // Modal de grupo
  let showGroupModal = $state(false);
  let editingGroup = $state<{ id: string; name: string } | null>(null);
  let showGroupDeleteConfirm = $state(false);
  let groupToDelete = $state<{ id: string; name: string } | null>(null);

  // Exclusão
  let showDeleteConfirm = $state(false);
  let profileToDelete = $state<any>(null);

  // Download automático da imagem antes de criar o container
  let showPull = $state(false);
  let pullImageName = $state("");
  let pendingInput = $state<any>(null);

  // Status da imagem no Docker Hub (só consultado quando não existe localmente)
  let remoteStatus = $state<Record<string, imagesApi.RemoteImageStatus>>({});

  async function ensureRemoteStatus(name: string) {
    const key = normalizeImageName(name);
    if (!key || remoteStatus[key]) return;
    remoteStatus[key] = "unknown";
    remoteStatus[key] = await imagesApi.checkRemoteImage(key);
  }

  function remoteStatusOf(name: string): imagesApi.RemoteImageStatus | null {
    return remoteStatus[normalizeImageName(name)] ?? null;
  }

  let imageOptions = $derived(
    Array.from(
      new Set(
        (images || [])
          .filter((img) => img.repo && img.repo !== "<none>")
          .map((img) => `${img.repo}:${img.tag || "latest"}`),
      ),
    ).sort(),
  );

  function imageExists(name: string): boolean {
    const wanted = normalizeImageName(name);
    return !!wanted && imageOptions.includes(wanted);
  }

  async function fetchAll() {
    loading = true;
    try {
      const [cfgList, grpList] = await Promise.all([
        imagesApi.listContainerConfigs(getProfileId()),
        imagesApi.listContainerGroups(getProfileId()),
      ]);
      configs = cfgList || [];
      groups = grpList || [];
    } catch {
      configs = [];
      groups = [];
    }
    if (
      selectedGroupId !== "all" &&
      selectedGroupId !== "ungrouped" &&
      !groups.some((g) => g.id === selectedGroupId)
    ) {
      selectedGroupId = "all";
    }
    await fetchImages();
    for (const c of configs) {
      if (c.image && !imageExists(c.image)) void ensureRemoteStatus(c.image);
    }
    loading = false;
  }

  function openCreateGroup() {
    editingGroup = null;
    showGroupModal = true;
  }

  function openEditGroup(group: { id: string; name: string }) {
    editingGroup = group;
    showGroupModal = true;
  }

  async function saveGroup(payload: { id?: string; name: string; memberIds: string[] }) {
    try {
      const saved = await imagesApi.saveContainerGroup({
        id: payload.id || "",
        name: payload.name,
        profileId: getProfileId(),
      });
      await imagesApi.setContainerGroupMembers(saved.id, payload.memberIds);
      const [cfgList, grpList] = await Promise.all([
        imagesApi.listContainerConfigs(getProfileId()),
        imagesApi.listContainerGroups(getProfileId()),
      ]);
      configs = cfgList || [];
      groups = grpList || [];
      notifySuccess(t("container_profiles.group_saved_success"));
    } catch (err: any) {
      notifyError(err?.message || String(err));
    }
  }

  function requestDeleteGroup(group: { id: string; name: string }) {
    groupToDelete = group;
    showGroupDeleteConfirm = true;
  }

  async function confirmDeleteGroup() {
    if (!groupToDelete) return;
    const id = groupToDelete.id;
    await imagesApi.deleteContainerGroup(id);
    groups = groups.filter((g) => g.id !== id);
    configs = configs.map((c) => (c.groupId === id ? { ...c, groupId: null } : c));
    if (selectedGroupId === id) selectedGroupId = "all";
    notifySuccess(t("container_profiles.group_deleted_success"));
  }

  async function fetchImages() {
    const server = getServer();
    if (!server) {
      images = [];
      return;
    }
    try {
      images = (await imagesApi.list(server)) || [];
    } catch {
      images = [];
    }
  }

  function openCreate(image = "") {
    modalProfile = null;
    modalImage = image;
    showModal = true;
  }

  function openEdit(cfg: any) {
    modalProfile = cfg;
    modalImage = cfg.image || "";
    showModal = true;
  }

  async function saveProfile(profile: Record<string, unknown>) {
    await imagesApi.saveContainerConfig({ ...profile, profileId: getProfileId() });
    configs = (await imagesApi.listContainerConfigs(getProfileId())) || [];
    notifySuccess(t("images.profile_saved_success"));
  }

  function requestDelete(cfg: any) {
    profileToDelete = cfg;
    showDeleteConfirm = true;
  }

  async function confirmDelete() {
    if (!profileToDelete) return;
    await imagesApi.deleteContainerConfig(profileToDelete.id);
    configs = configs.filter((c) => c.id !== profileToDelete.id);
    notifySuccess(t("images.profile_deleted_success"));
  }

  async function createContainer(input: any) {
    const server = getServer();
    if (!server) return notifyError(t("container_profiles.no_vps"));

    const netName = (input?.network || "").trim();
    if (netName) {
      if (!isValidNetworkName(netName)) {
        return notifyError(t("images.invalid_network_name_error"));
      }
      try {
        const res = await listNetworks(server);
        const existing = (res?.networks || []).map((n: any) => n.name);
        if (!existing.includes(netName)) {
          const created = await createNetwork(server, { name: netName, driver: "bridge" });
          if (!created?.success) {
            return notifyError(created?.message || `Erro ao criar rede '${netName}'.`);
          }
        }
      } catch (err: any) {
        return notifyError(err?.message || `Erro ao verificar rede '${netName}'.`);
      }
    }

    const result = await ContainerService.CreateContainer(server, input);
    if (!result?.success) {
      return notifyError(result?.message || "Não foi possível criar o container.");
    }
    notifySuccess(result.message || "Container criado com sucesso!");
    triggerRefresh();
  }

  /** Cria o container; se a imagem não existir no servidor, baixa antes. */
  async function launch(input: any) {
    const server = getServer();
    if (!server) return notifyError(t("container_profiles.no_vps"));
    if (!input?.image?.trim()) return notifyError(t("container_profiles.no_image"));

    await fetchImages();
    if (imageExists(input.image)) {
      await createContainer(input);
      return;
    }

    const status = await imagesApi.checkRemoteImage(normalizeImageName(input.image));
    if (status === "not_found") {
      return notifyError(
        t("container_profiles.image_not_found", { image: input.image }),
      );
    }

    pendingInput = input;
    pullImageName = normalizeImageName(input.image);
    showPull = true;
    imagesApi
      .pull(server, pullImageName, getProfileId())
      .then((res) => {
        if (!res?.success) notifyError(res?.message || "Falha ao baixar imagem");
      })
      .catch((err) => notifyError(err?.message || String(err)));
  }

  async function onPullComplete() {
    const input = pendingInput;
    pendingInput = null;
    await fetchImages();
    if (input) await createContainer(input);
  }

  function launchFromProfile(cfg: any) {
    return launch(profileToCreateInput(cfg));
  }

  return {
    get configs() { return configs; },
    get groups() { return groups; },
    get selectedGroupId() { return selectedGroupId; },
    set selectedGroupId(v: string) { selectedGroupId = v; },
    get images() { return images; },
    get imageOptions() { return imageOptions; },
    get loading() { return loading; },
    get showModal() { return showModal; },
    set showModal(v: boolean) { showModal = v; },
    get modalProfile() { return modalProfile; },
    get modalImage() { return modalImage; },
    get showGroupModal() { return showGroupModal; },
    set showGroupModal(v: boolean) { showGroupModal = v; },
    get editingGroup() { return editingGroup; },
    get showGroupDeleteConfirm() { return showGroupDeleteConfirm; },
    set showGroupDeleteConfirm(v: boolean) { showGroupDeleteConfirm = v; },
    get groupToDelete() { return groupToDelete; },
    get showDeleteConfirm() { return showDeleteConfirm; },
    set showDeleteConfirm(v: boolean) { showDeleteConfirm = v; },
    get profileToDelete() { return profileToDelete; },
    get showPull() { return showPull; },
    set showPull(v: boolean) { showPull = v; },
    get pullImageName() { return pullImageName; },
    imageExists,
    remoteStatusOf,
    fetchAll,
    openCreate,
    openEdit,
    openCreateGroup,
    openEditGroup,
    saveGroup,
    requestDeleteGroup,
    confirmDeleteGroup,
    saveProfile,
    requestDelete,
    confirmDelete,
    launch,
    launchFromProfile,
    onPullComplete,
  };
}
