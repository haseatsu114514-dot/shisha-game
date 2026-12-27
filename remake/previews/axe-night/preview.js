import { mountRush } from "../../js/axe-rush/main.js";
import { installStandaloneRotateGuard } from "../../js/core/rotate-guard.js";

installStandaloneRotateGuard();
mountRush(document.querySelector("main"));
