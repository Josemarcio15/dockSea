import type { VpsServer } from "../../../bindings/go-walis/internal/core/db/models.js";
import type { ImageHistoryItem } from "../../../bindings/go-walis/internal/core/db/models.js";
import { imageWailsApi } from "$lib/domains/images";
import * as configWailsApi from "../../../bindings/go-walis/internal/config/configservice.js";
import * as imageServiceApi from "../../../bindings/go-walis/internal/images/imageservice.js";

export type RemoteImageStatus = "found" | "not_found" | "unknown";

export async function checkRemoteImage(imageName: string): Promise<RemoteImageStatus> {
  try {
    return ((await (imageServiceApi as any).CheckRemoteImage(imageName)) || "unknown") as RemoteImageStatus;
  } catch {
    return "unknown";
  }
}

export const api = imageWailsApi;
export type { VpsServer, ImageHistoryItem };
export function list(server: VpsServer) {
  return api.listImages(server);
}

export function pull(server: VpsServer, imageName: string, profileId: string) {
  return api.pullImage(server, imageName, profileId);
}

export function remove(server: VpsServer, imageIds: string[]) {
  return api.deleteImages(server, imageIds);
}

export function listHistory(profileId: string) {
  return api.listHistory(profileId);
}

export function deleteHistory(ids: string[]) {
  return api.deleteHistory(ids);
}

export function clearHistory(profileId: string) {
  return api.clearHistory(profileId);
}

export function transferImages(
  source: VpsServer,
  destination: VpsServer,
  imageIds: string[],
) {
  return api.transferImages(source, destination, imageIds);
}

export function listContainerConfigs(profileId: string) {
  return (configWailsApi as any).ListContainerConfigs(profileId);
}

export function saveContainerConfig(config: Record<string, unknown>) {
  return (configWailsApi as any).SaveContainerConfig(config);
}

export function deleteContainerConfig(id: string) {
  return (configWailsApi as any).DeleteContainerConfig(id);
}

export function listContainerGroups(profileId: string) {
  return (configWailsApi as any).ListContainerGroups(profileId);
}

export function saveContainerGroup(group: Record<string, unknown>) {
  return (configWailsApi as any).SaveContainerGroup(group);
}

export function deleteContainerGroup(id: string) {
  return (configWailsApi as any).DeleteContainerGroup(id);
}

export function setContainerGroupMembers(groupId: string, configIds: string[]) {
  return (configWailsApi as any).SetContainerGroupMembers(groupId, configIds);
}
