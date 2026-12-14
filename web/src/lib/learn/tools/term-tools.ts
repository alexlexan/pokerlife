// web/src/lib/learn/tools/term-tools.ts — glossary terms that end with «Посчитать в калькуляторе», and the
// prefilled example each banner opens.
export type Tool = "equity" | "icm";
export const TOOLS: readonly Tool[] = ["equity", "icm"];
export const TOOL_PATH: Record<Tool, string> = { equity: "/learn/tools/equity", icm: "/learn/tools/icm" };
export const TERM_TOOLS: Record<string, Tool> = { equity: "equity", outs: "equity", "pot-odds": "equity", icm: "icm", bubble: "icm", chop: "icm" };
/** Banner links: AK of spades vs queens on K♥ 10♠ 4♠; the 4-handed bubble preset. */
export const TOOL_EXAMPLE: Record<Tool, string> = {
  equity: `${TOOL_PATH.equity}?g=nlh&h=AsKs%2CQhQd&b=KhTs4s`,
  icm: `${TOOL_PATH.icm}?s=40000%2C30000%2C20000%2C10000&p=5000%2C3000%2C2000`,
};
