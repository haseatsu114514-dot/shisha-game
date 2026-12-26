import { installRotateGuard } from "./core/rotate-guard.js";

installRotateGuard();

// 従来の七口対戦も同じ試遊ページで再現できるように残す。
if (new URLSearchParams(location.search).get("mode") === "classic") {
  await import("./ichidai-classic.js");
} else {
  await import("./minigames/ichidai-arena.js");
}
