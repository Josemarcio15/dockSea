import { ROUTES, type Route } from "./navigation.types";

export const navigation = $state({
  currentRoute: "servers" as Route,
  // Imagem pré-selecionada para abrir "Novo perfil" na aba Perfis de Container
  pendingImage: "",
});

export function navigate(route: Route): void {
  if (!ROUTES.includes(route)) return;
  navigation.currentRoute = route;
}
