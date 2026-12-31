// src/invariant.ts
var PACKAGE_NAME = "dsh-glass-theme";
var name = "glass-theme-invariant";
var inject = ["invariants"];
var install = () => {
};
var apply = (ctx) => Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install));
export {
  apply,
  inject,
  name
};
