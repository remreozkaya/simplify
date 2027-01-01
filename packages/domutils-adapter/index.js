// css-select 5 expects domutils 3's re-export. Remove once cheerio-select
// supports css-select 7, which sources the predicate directly.
export * from "domutils-upstream";
export { isTag } from "domhandler";
