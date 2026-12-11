// Shared by the feed view hook (client) and the root layout's <head> script (server).

export type FeedView = "grid" | "carousel";

export const FEED_VIEW_KEY = "pl:feed-view";
export const DEFAULT_FEED_VIEW: FeedView = "carousel";

/**
 * Runs in <head> before the first paint: puts the stored feed view on <html data-feed-view>, so the server-rendered
 * feed (see useFeedView: null) shows the chosen view at once — the server cannot read localStorage. Only markup
 * rendered before hydration may rely on it: React drops the attribute when it hydrates <html>.
 */
export const FEED_VIEW_SCRIPT = `try{var v=JSON.parse(localStorage.getItem("${FEED_VIEW_KEY}"));document.documentElement.dataset.feedView=v==="grid"?"grid":"${DEFAULT_FEED_VIEW}"}catch(_){document.documentElement.dataset.feedView="${DEFAULT_FEED_VIEW}"}`;
