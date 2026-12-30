import * as LocaleWails from "$bindings/locale/localeservice";
import { navigation } from "$shared/navigation/navigation.svelte";

// Reactive translations map holding all language dictionaries loaded from ~/Documents/DockSea/locales/
const translations = $state<Record<string, any>>({});
let availableLocales = $state<string[]>([]);
let localesDirectoryPath = $state<string>("");

// Reactive locale state — Svelte 5 $state rune via .svelte.ts extension
let storedLocale = "pt-BR";
if (typeof localStorage !== "undefined") {
  storedLocale = localStorage.getItem("locale") || "pt-BR";
}
let currentLocale = $state(storedLocale || "pt-BR");

// Rastreamento não-reativo de chaves t() por rota (evita state_unsafe_mutation em $derived)
const renderedKeysByRoute = new Map<string, Set<string>>();
let renderedKeysVersion = $state(0);
let notifyScheduled = false;

function recordRenderedTranslationKey(key: string): void {
  if (!key || key.startsWith("theme_editor.")) return;
  const route = navigation.currentRoute || "servers";
  let set = renderedKeysByRoute.get(route);
  if (!set) {
    set = new Set<string>();
    renderedKeysByRoute.set(route, set);
  }
  if (!set.has(key)) {
    set.add(key);
    if (!notifyScheduled) {
      notifyScheduled = true;
      queueMicrotask(() => {
        notifyScheduled = false;
        renderedKeysVersion++;
      });
    }
  }
}

export function getRenderedKeysForRoute(route: string): string[] {
  void renderedKeysVersion;
  return Array.from(renderedKeysByRoute.get(route) ?? []);
}

export function getLocalePrefixesForRoute(route: string): string[] {
  const aliases: Record<string, string[]> = {
    "container-profiles": ["container_profiles", "container-profiles"],
    container_profiles: ["container_profiles", "container-profiles"],
    servers: ["devices", "servers"],
    devices: ["devices", "servers"],
  };
  return aliases[route] || [route, route.replace(/-/g, "_")];
}

/**
 * Load all locale files from ~/Documents/DockSea/locales/ via Wails
 */
export async function initLocalesFromDisk(): Promise<void> {
  try {
    if (typeof LocaleWails.LoadAllLocales === "function") {
      const diskLocales = await LocaleWails.LoadAllLocales();
      if (diskLocales && typeof diskLocales === "object") {
        for (const [localeKey, jsonStr] of Object.entries(diskLocales)) {
          if (jsonStr) {
            try {
              const parsed = JSON.parse(jsonStr);
              translations[localeKey] = parsed;
            } catch (err) {
              console.warn(`[Locale] Falha ao analisar JSON do locale '${localeKey}':`, err);
            }
          }
        }
      }
    }

    if (typeof LocaleWails.ListLocales === "function") {
      const list = await LocaleWails.ListLocales();
      if (list && list.length > 0) {
        availableLocales = Array.from(new Set([...list, "pt-BR", "en-US"]));
      }
    }

    if (typeof LocaleWails.GetLocalesDir === "function") {
      localesDirectoryPath = (await LocaleWails.GetLocalesDir()) || "";
    }
  } catch (e) {
    console.warn("[Locale] Erro ao carregar locales do disco via Wails:", e);
  }
}

// Auto-run on startup if running in browser/webview environment
if (typeof window !== "undefined") {
  void initLocalesFromDisk();
}

export function getAvailableLocales(): string[] {
  return availableLocales;
}

export function getLocalesDirectory(): string {
  return localesDirectoryPath;
}

export function setLocale(locale: string) {
  const chosen = translations[locale] ? locale : "en-US";
  currentLocale = chosen;
  if (typeof localStorage !== "undefined") {
    localStorage.setItem("locale", chosen);
  }
}

export function getLocale(): string {
  return currentLocale;
}

/**
 * Translate a dot-notation key using the current reactive locale.
 * Components that call t() in templates will re-render automatically
 * when setLocale() changes currentLocale (because it's a $state rune).
 */
export function t(
  key: string,
  params?: Record<string, string | number>,
): string {
  recordRenderedTranslationKey(key);
  const parts = key.split(".");
  let value: any = translations[currentLocale] || translations["en-US"];

  for (const part of parts) {
    if (value && typeof value === "object" && part in value) {
      value = value[part];
    } else {
      // Fallback to English
      let fallbackValue: any = translations["en-US"];
      for (const fbPart of parts) {
        if (
          fallbackValue &&
          typeof fallbackValue === "object" &&
          fbPart in fallbackValue
        ) {
          fallbackValue = fallbackValue[fbPart];
        } else {
          fallbackValue = key;
          break;
        }
      }
      value = fallbackValue;
      break;
    }
  }

  if (typeof value !== "string") {
    return key;
  }

  if (params) {
    let result = value;
    for (const [k, v] of Object.entries(params)) {
      result = result.replace(new RegExp(`{${k}}`, "g"), String(v));
    }
    return result;
  }

  return value;
}

class LocaleState {
  version = $state(0);
}
export const localeVersionState = new LocaleState();

/**
 * Retorna todas as traduções achatadas em dot-notation (ex: "containers.title", "common.save")
 */
export function getFlattenedTranslations(
  targetLocale?: string,
  filterSection?: string
): { key: string; value: string }[] {
  // Registrar dependência reativa
  const _ = localeVersionState.version;
  const loc = targetLocale || currentLocale;
  const source = translations[loc] || translations["pt-BR"] || translations["en-US"] || {};
  const list: { key: string; value: string }[] = [];

  function recurse(obj: any, prefix = "") {
    if (!obj || typeof obj !== "object") return;
    for (const [k, v] of Object.entries(obj)) {
      const fullKey = prefix ? `${prefix}.${k}` : k;
      if (typeof v === "string") {
        if (
          !filterSection ||
          filterSection === "all" ||
          fullKey.startsWith(filterSection + ".") ||
          fullKey === filterSection
        ) {
          list.push({ key: fullKey, value: v });
        }
      } else if (typeof v === "object" && v !== null) {
        recurse(v, fullKey);
      }
    }
  }

  recurse(source);
  return list;
}

/**
 * Retorna a chave do locale usada para um botão em determinada rota
 */
export function getButtonTranslationKey(route: string, btnKey: string): string {
  // Mapeamentos específicos por rota
  const routeSpecificKeys: Record<string, Record<string, string>> = {
    servers: {
      manage_vps_btn: "devices.manage_vps",
      add_first_btn: "devices.add_first",
      connect_btn: "devices.activate",
      view_containers_btn: "devices.view_containers",
    },
    config_modal: {
      create_container_btn: "config_modal.create_container_btn",
      cancel_btn: "config_modal.cancel_btn",
      new_profile_btn: "config_modal.new_profile_btn",
      load_profile_btn: "config_modal.load_profile_btn",
      delete_profile_btn: "config_modal.delete_profile_btn",
      save_profile_btn: "config_modal.save_profile_btn",
      add_port_btn: "config_modal.add_port_btn",
      add_env_btn: "config_modal.add_env_btn",
      add_volume_btn: "config_modal.add_volume_btn",
      add_command_btn: "config_modal.add_command_btn",
      remove_item_btn: "config_modal.remove_item_btn",
      json_example_btn: "config_modal.json_example_btn",
      json_copy_btn: "config_modal.json_copy_btn",
      confirm_yes_btn: "config_modal.confirm_yes_btn",
      confirm_no_btn: "config_modal.confirm_no_btn",
    },
    images: {
      create_container_btn: "images.create_container_btn",
      pull_btn: "images.pull_btn",
      prune_btn: "volumes.prune_btn",
      delete_btn: "images.delete_selected",
      select_all_btn: "common.select_all",
    },
    containers: {
      start_btn: "containers.start",
      stop_btn: "containers.stop",
      restart_btn: "containers.restart",
      delete_btn: "containers.delete",
      select_all_btn: "common.select_all",
      refresh_btn: "common.refresh",
      view_labels_btn: "containers.card_view_labels",
      view_env_btn: "containers.card_view_env",
      view_logs_btn: "containers.card_view_logs",
    },
    volumes: {
      new_volume_btn: "volumes.new_volume",
      prune_btn: "volumes.prune_btn",
      delete_btn: "volumes.delete_selected",
      select_all_btn: "common.select_all",
      refresh_btn: "common.refresh",
    },
    networks: {
      new_network_btn: "networks.new_network",
      prune_btn: "networks.prune_btn",
      delete_btn: "networks.delete_selected",
      select_all_btn: "common.select_all",
      refresh_btn: "common.refresh",
    },
    stacks: {
      new_stack_btn: "stacks.new_stack",
      deploy_btn: "stacks.deploy_btn",
      stop_btn: "stacks.stop_btn",
      logs_btn: "stacks.logs_btn",
      edit_btn: "stacks.edit_btn",
      remove_remote_btn: "stacks.remove_remote_btn",
      delete_local_btn: "stacks.delete_local_btn",
      browse_folder_btn: "stacks.browse_folder_btn",
    },
    builder: {
      build_btn: "builder.build_btn",
      browse_folder_btn: "builder.select_folder",
    },
    config: {
      add_server_btn: "config.add_server_btn",
      activate_btn: "devices.activate",
      test_conn_btn: "config.test_conn_btn",
      edit_btn: "config.edit",
      delete_btn: "config.remove",
      backup_btn: "config.db_backup_btn",
      restore_btn: "config.db_restore_btn",
      reset_btn: "config.db_reset_btn",
    },
    profiles: {
      new_profile_btn: "profiles.new_profile",
      select_btn: "profiles.select_btn",
      edit_btn: "common.edit",
      save_btn: "common.save",
      delete_btn: "common.delete",
    },
    extras: {
      refresh_btn: "common.refresh",
      test_nginx_btn: "extras.test_nginx",
      restart_nginx_btn: "extras.restart_nginx",
      view_logs_btn: "extras.view_logs",
      delete_file_btn: "extras.delete_file",
      new_site_btn: "extras.new_site",
      enable_site_btn: "extras.btn_enable",
      save_site_btn: "extras.btn_save",
      back_btn: "extras.btn_back",
      delete_selected_btn: "extras.btn_delete_selected",
    },
  };

  if (routeSpecificKeys[route]?.[btnKey]) {
    return routeSpecificKeys[route][btnKey];
  }

  return `${route.replace(/-/g, "_")}.${btnKey}`;
}

/**
 * Atualiza o valor de uma chave no dicionário em memória e salva no arquivo .json em disco
 */
export async function updateLocaleTranslationKey(
  key: string,
  newValue: string,
  targetLocale?: string
): Promise<boolean> {
  const loc = targetLocale || currentLocale;
  if (!translations[loc]) {
    translations[loc] = {};
  }

  const parts = key.split(".");
  let currentObj = translations[loc];

  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!currentObj[part] || typeof currentObj[part] !== "object") {
      currentObj[part] = {};
    }
    currentObj = currentObj[part];
  }

  const lastPart = parts[parts.length - 1];
  currentObj[lastPart] = newValue;
  translations[loc] = { ...translations[loc] };
  localeVersionState.version += 1;

  // Persistir no arquivo ~/Documents/DockSea/locales/{loc}.json
  try {
    if (typeof LocaleWails.SaveLocale === "function") {
      const jsonContent = JSON.stringify(translations[loc], null, 2);
      await LocaleWails.SaveLocale(loc, jsonContent);
      return true;
    }
  } catch (err) {
    console.warn(`[Locale] Falha ao salvar arquivo '${loc}.json' em disco:`, err);
  }
  return false;
}

/**
 * Exporta a tradução do locale especificado para um arquivo no disco
 */
export async function exportLocaleToFile(
  destinationPath: string,
  localeKey?: string,
): Promise<boolean> {
  const loc = localeKey || currentLocale;
  const contentObj = translations[loc] || translations["pt-BR"] || {};
  const jsonStr = JSON.stringify(contentObj, null, 2);

  try {
    if (typeof (LocaleWails as any).ExportLocaleToFile === "function") {
      await (LocaleWails as any).ExportLocaleToFile(destinationPath, jsonStr);
      return true;
    }
    return false;
  } catch (err) {
    console.error("[Locale] Falha ao exportar tradução:", err);
    throw err;
  }
}

function sortObjectKeysDeep(obj: any): any {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
  const sorted: Record<string, any> = {};
  for (const key of Object.keys(obj).sort()) {
    sorted[key] = sortObjectKeysDeep(obj[key]);
  }
  return sorted;
}

/**
 * Cria um novo idioma clonando as chaves de um idioma base (ex: "en-US" ou "pt-BR")
 * e ativa imediatamente para tradução ao vivo.
 */
export async function createLocaleFromBase(
  newCode: string,
  displayName: string,
  author: string,
  baseLocale = "en-US",
): Promise<boolean> {
  const cleanCode = newCode.trim();
  if (!cleanCode) return false;

  const baseData = translations[baseLocale] || translations["en-US"] || translations["pt-BR"] || {};
  const cloned = JSON.parse(JSON.stringify(baseData));
  cloned._meta = {
    code: cleanCode,
    name: displayName.trim() || cleanCode,
    author: author.trim() || "Community",
    baseLocale,
  };

  const formatted = JSON.stringify(sortObjectKeysDeep(cloned), null, 2);
  if (typeof LocaleWails.SaveLocale === "function") {
    await LocaleWails.SaveLocale(cleanCode, formatted);
  }
  translations[cleanCode] = cloned;
  if (!availableLocales.includes(cleanCode)) {
    availableLocales = [...availableLocales, cleanCode];
  }
  setLocale(cleanCode);
  return true;
}

/**
 * Retorna o texto de referência de um idioma base (ex: pt-BR ou en-US) para uma chave.
 */
export function getReferenceTranslation(key: string, baseLocale = "pt-BR"): string {
  const parts = key.split(".");
  let val: any = translations[baseLocale] || translations["en-US"];
  for (const p of parts) {
    if (val && typeof val === "object" && p in val) {
      val = val[p];
    } else {
      return "";
    }
  }
  return typeof val === "string" ? val : "";
}

/**
 * Verifica se a tradução omitiu algum placeholder {variavel} presente no texto original.
 */
export function findMissingPlaceholders(original: string, translated: string): string[] {
  const matches = original.match(/\{[a-zA-Z0-9_]+\}/g);
  if (!matches) return [];
  return Array.from(new Set(matches)).filter((ph) => !translated.includes(ph));
}

/**
 * Exporta o idioma atual como .json formatado e ordenado alfabeticamente para PRs no GitHub.
 */
export function downloadCurrentLocaleJson(): void {
  const code = currentLocale;
  const data = translations[code] || {};
  const formatted = JSON.stringify(sortObjectKeysDeep(data), null, 2);
  if (typeof document === "undefined") return;
  const blob = new Blob([formatted], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${code}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Importa um arquivo .json externo de traduções para a pasta de locales e ativa
 */
export async function importLocaleFromFile(sourcePath: string): Promise<string> {
  try {
    if (typeof (LocaleWails as any).ImportLocaleFromFile === "function") {
      const localeName = await (LocaleWails as any).ImportLocaleFromFile(sourcePath);
      if (localeName) {
        await initLocalesFromDisk();
        setLocale(localeName);
        return localeName;
      }
    }
    throw new Error("Serviço de importação de traduções indisponível");
  } catch (err) {
    console.error("[Locale] Falha ao importar arquivo de tradução:", err);
    throw err;
  }
}

