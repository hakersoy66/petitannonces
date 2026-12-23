"use client";
import { useEffect } from "react";

// Client-side section tabs for long admin pages: panels are marked with
// data-admin-tab="Label" in the page markup; panels sharing a label are
// shown together. First label is active by default. No URL change, page
// content and state stay mounted (panels are only hidden with display:none).
export default function AdminSectionTabs({ targetId }: { targetId: string }) {
  useEffect(() => {
    const container = document.getElementById(targetId);
    if (!container) return;
    const panels = Array.from(container.querySelectorAll<HTMLElement>("[data-admin-tab]"));
    if (panels.length < 2) return;
    const labels: string[] = [];
    for (const p of panels) {
      const l = p.getAttribute("data-admin-tab") || "Section";
      if (!labels.includes(l)) labels.push(l);
    }
    if (labels.length < 2) return;
    const bar = document.createElement("div");
    bar.className = "admin-section-tabs";
    bar.setAttribute("role", "tablist");
    let active = labels[0];
    const buttons: HTMLButtonElement[] = [];
    const apply = () => {
      for (const p of panels) p.style.display = p.getAttribute("data-admin-tab") === active ? "" : "none";
      buttons.forEach((b, i) => {
        const on = labels[i] === active;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
      });
    };
    labels.forEach((label) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.setAttribute("role", "tab");
      b.addEventListener("click", () => { active = label; apply(); });
      buttons.push(b);
      bar.appendChild(b);
    });
    const head = container.querySelector(":scope > .admin-page-head, :scope > .admin-workspace-hero");
    if (head) head.after(bar); else container.prepend(bar);
    apply();
    return () => { bar.remove(); panels.forEach((p) => { p.style.display = ""; }); };
  }, [targetId]);
  return null;
}
