import { createRouter, publicQuery } from "./middleware";
import { getCatalogSnapshot } from "./queries/catalog";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  catalog: createRouter({
    snapshot: publicQuery.query(() => getCatalogSnapshot()),
  }),
});

export type AppRouter = typeof appRouter;
