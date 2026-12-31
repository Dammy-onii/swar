// base './' lets the built game be hosted from any folder. The targets match the check in src/shell/boot.js.
export default {
  base: './',
  build: { target: ['chrome105', 'edge105', 'firefox121', 'safari16'], chunkSizeWarningLimit: 1200 },
};
