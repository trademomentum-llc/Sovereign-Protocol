export const copy = {
  text1: "Origin → source × relation → functional target",
  text2: "Cumulative relationship weight",
  text3: "Weighted degree",
  text4: "The functional atlas",
  text5: "PRIMITIVES / RELATIONS / RECORDED EFFECTS",
  text6: "01  Origin categories",
  text7: "02  Source primitives",
  text8: "03  Relations",
  text9: "04  Output categories",
  text10: "Each ribbon is grounded in a directed relationship record.",
  text11: "Width = relationship strength  /  Colour = category or relation",
  text12: "Four-stage functional cross-reference",
  text13: "Origin categories",
  text14: "Source × relation",
  text15: "Weighted links across categories",
  text16: "Functional composition",
  text17: "Origin × source → source × relation",
  text18: "Switch to light mode",
  text19: "Switch to dark mode",
  text20: "Light mode",
  text21: "Dark mode",
  text22: "Image failed to load",
  text23: "Image could not be generated",
  text24: "Download failed. Try again or choose SVG.",
};

export function localize(value) {
  let result = String(value);
  const replacements = [
    ["当月占比", "Share"],
    ["占当月", "of visible weight"],
    ["笔订单", "weighted links"],
    ["笔", "weight"],
    ["截至", "through"],
    ["累计", "cumulative"],
    ["月份", "Period"],
  ];
  for (const [before, after] of replacements) result = result.split(before).join(after);
  return result;
}
