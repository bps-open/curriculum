import { create } from "storybook/theming";

/** The site around the examples: the values of tailwind.css, which it cannot read. */
export const theme = create({
  base: "light",
  brandTitle: "BPS UI",
  brandUrl: "./",
  brandTarget: "_self",
  fontBase: "'Inter Variable', Inter, ui-sans-serif, system-ui, sans-serif",
  colorPrimary: "#d41a1d",
  colorSecondary: "#8e1416",
  appBg: "#f4f4f4",
  appPreviewBg: "#ffffff",
  appBorderColor: "#e8e8e8",
  appBorderRadius: 8,
  textColor: "#121212",
  textMutedColor: "#545454",
  barTextColor: "#545454",
  barSelectedColor: "#8e1416",
  barHoverColor: "#121212",
  inputBorder: "#808080",
  inputBorderRadius: 6,
});
