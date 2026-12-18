import type { BookmakerId } from "@oddsense/shared";
import { bet9jaAdapter } from "./bet9ja/adapter";
import { betkingAdapter } from "./betking/adapter";
import { sportybetAdapter } from "./sportybet/adapter";
import type { BookmakerAdapter } from "./types";

const adapters: Record<BookmakerId, BookmakerAdapter> = {
  sportybet: sportybetAdapter,
  bet9ja: bet9jaAdapter,
  betking: betkingAdapter,
};

export function getAdapter(id: BookmakerId): BookmakerAdapter {
  return adapters[id];
}

export function allAdapters(): BookmakerAdapter[] {
  return Object.values(adapters);
}
