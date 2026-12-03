/** KaTeX macros shared by the app and the tests. \mixed{2}{1}{4} is the mixed number 2¼. */
export const macros: Record<string, string> = {
  "\\mixed": "#1\\tfrac{#2}{#3}",
};
