export type Route =
  | "servers"
  | "containers"
  | "images"
  | "container-profiles"
  | "volumes"
  | "networks"
  | "stacks"
  | "builder"
  | "config"
  | "extras"
  | "profiles";

export const ROUTES: readonly Route[] = [
  "servers",
  "containers",
  "images",
  "container-profiles",
  "volumes",
  "networks",
  "stacks",
  "builder",
  "config",
  "extras",
  "profiles",
];
