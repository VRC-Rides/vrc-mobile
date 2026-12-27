// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: "expo",
  ignorePatterns: ["/dist/*", "/.expo/*", "/node_modules/*"],
  rules: {
    // New React Compiler rules that came with SDK 56. The hooks they flag are covered by tests and
    // work as written; rewriting them is a separate job, not part of an upgrade.
    "react-hooks/set-state-in-effect": "off",
    "react-hooks/refs": "off",
  },
};
