import "../styles/components/header.css";
import { getUsuarioAtual } from "../utils/storage";

export function renderNavbar(containerId = "navbar"): void {
  const container = document.getElementById(containerId);
  if (!container) return;

  const usuario = getUsuarioAtual();
  const token = localStorage.getItem("token");

  const links: Array<{ href: string; label: string }> = [
    { href: "/index.html", label: "Calculadora" },
  ];

  if (usuario || token) {
    links.push(
      { href: "/historico.html", label: "Histórico" },
      { href: "/perfil.html", label: "Perfil" },
    );

    if (usuario?.tipo_usuario === "administrador") {
      links.push({ href: "/admin.html", label: "Admin" });
    }
  } else {
    links.push({ href: "/login.html", label: "Entrar" });
  }

  const nav = document.createElement("nav");
  nav.className = "app-header";

  const inner = document.createElement("div");
  inner.className = "app-header-inner";

  const brand = document.createElement("a");
  brand.className = "brand";
  brand.href = "/index.html";
  brand.textContent = "Tributo Fácil";

  const ul = document.createElement("ul");
  ul.className = "nav-links";

  const currentPath = window.location.pathname;

  for (const link of links) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = link.href;
    a.textContent = link.label;
    if (
      currentPath === link.href ||
      (currentPath === "/" && link.href === "/index.html")
    ) {
      a.className = "active";
      a.setAttribute("aria-current", "page");
    }
    li.appendChild(a);
    ul.appendChild(li);
  }

  inner.append(brand, ul);
  nav.appendChild(inner);
  container.replaceChildren(nav);
}
