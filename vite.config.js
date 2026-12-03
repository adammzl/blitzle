// base './' is required: the artifact viewer serves the page under /_f/v1/, so root-absolute /assets/... URLs 404.
// Split three.js into its own file to keep each script small.
export default {
  base: './',
  build: { chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
};
