// Local test builds on Windows: put the app's CMake output in a short folder, because the default
// one is inside android/app and the paths go past Windows' 260-character limit.
const { withAppBuildGradle } = require("expo/config-plugins");

module.exports = function shortCxxDir(config, { dir }) {
  return withAppBuildGradle(config, (c) => {
    const line = `    externalNativeBuild { cmake { buildStagingDirectory = file("${dir}") } }`;
    if (!c.modResults.contents.includes("buildStagingDirectory")) {
      c.modResults.contents = c.modResults.contents.replace(/android\s*\{/, (m) => `${m}\n${line}`);
    }
    return c;
  });
};
