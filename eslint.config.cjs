const { FlatCompat } = require("@eslint/eslintrc");

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

module.exports = [
  ...compat.extends("eslint-config-next"),
  {
    ignores: ["node_modules/", ".next/", "out/", "dist/", "build/"],
  },
];
