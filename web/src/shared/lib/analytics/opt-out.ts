/** localStorage key: this browser is ours, not a visitor's. */
const KEY = "analytics-off";

/**
 * Runs in <head> before gtag. Opening any page with `?analytics=off` stops GA4 in this browser for good (the team's own
 * visits), `?analytics=on` brings it back. `ga-disable-<id>` is GA's own switch, read before every hit.
 */
export const optOutScript = (gaId: string) =>
  `try{var a=new URLSearchParams(location.search).get("analytics");if(a==="off")localStorage.setItem("${KEY}","1");if(a==="on")localStorage.removeItem("${KEY}");if(localStorage.getItem("${KEY}"))window[${JSON.stringify(`ga-disable-${gaId}`)}]=true}catch(_){}`;
