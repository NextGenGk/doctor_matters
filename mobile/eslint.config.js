// https://docs.expo.dev/guides/using-eslint/
const path = require('path');
const { defineConfig } = require('eslint/config');

function loadExpoConfig() {
  try {
    return require('eslint-config-expo/flat');
  } catch (err) {
    // Workspace hoisting can place eslint-config-expo next to root Next.js eslint@8,
    // causing default.js's require('eslint/config') to miss mobile's eslint@9.
    if (err?.code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw err;
    const expoPkgDir = path.dirname(require.resolve('eslint-config-expo/package.json'));
    const globals = require(require.resolve('globals', { paths: [expoPkgDir, process.cwd()] }));
    const { allExtensions } = require('eslint-config-expo/flat/utils/extensions.js');
    return defineConfig([
      ...require('eslint-config-expo/flat/utils/core.js'),
      ...require('eslint-config-expo/flat/utils/typescript.js'),
      ...require('eslint-config-expo/flat/utils/react.js'),
      ...require('eslint-config-expo/flat/utils/expo.js'),
      {
        settings: {
          'import/extensions': allExtensions,
          'import/resolver': { node: { extensions: allExtensions } },
        },
        languageOptions: {
          globals: {
            ...globals.browser,
            __DEV__: 'readonly',
            ErrorUtils: false,
            FormData: false,
            XMLHttpRequest: false,
            alert: false,
            cancelAnimationFrame: false,
            cancelIdleCallback: false,
            clearImmediate: false,
            fetch: false,
            navigator: false,
            process: false,
            requestAnimationFrame: false,
            requestIdleCallback: false,
            setImmediate: false,
            window: false,
            'shared-node-browser': true,
          },
        },
      },
      { files: ['*.web.*'] },
    ]);
  }
}

module.exports = defineConfig([
  loadExpoConfig(),
  {
    ignores: ['dist/*'],
  },
]);
