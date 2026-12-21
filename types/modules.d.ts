// Untyped helpers the tests import directly.
//
// The audit tests read the build's own .mjs helpers (the sitemap fixture, the
// deploy-migrate script) so a guard checks the real file rather than a copy.
// Those files have no declaration, and with `strict` that is seven TS7016
// errors the moment tests are typechecked. The module shapes are not used for
// anything but calling them, so a permissive declaration is the honest one.
declare module "*.mjs";
