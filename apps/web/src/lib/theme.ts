export type Theme = "light" | "dark" | "system";
export const THEME_STORAGE_KEY = "arthasense-theme";
export const SYSTEM_DARK = "(prefers-color-scheme: dark)";

export function preference(value: string | null): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

// Resolve before paint even when access to persistent storage is denied.
export const THEME_INIT_SCRIPT = `(function(){
var root=document.documentElement,t;
try{t=localStorage.getItem("${THEME_STORAGE_KEY}")}catch{}
if(t!=="light"&&t!=="dark")t="system";
root.dataset.preference=t;
root.dataset.theme=t==="system"?(window.matchMedia?.("${SYSTEM_DARK}").matches?"dark":"light"):t;
})()`;
