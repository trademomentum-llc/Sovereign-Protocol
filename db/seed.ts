import { getDb } from "../api/queries/connection";
import data from "./seed-data.json";
import {
  actions,
  categories,
  clusterMembers,
  clusters,
  mechanismActions,
  mechanisms,
  primitiveMetadata,
  primitiveTags,
  primitives,
  provenance,
  quarks,
  relationships,
  tags,
} from "./schema";

async function seed() {
  const db = getDb();
  console.log("Seeding verified primitives snapshot...");

  await db.transaction(async (tx) => {
    for (const table of [
      primitiveMetadata,
      primitiveTags,
      provenance,
      clusterMembers,
      clusters,
      mechanismActions,
      mechanisms,
      actions,
      quarks,
      relationships,
      primitiveTags,
      tags,
      primitives,
      categories,
    ]) {
      await tx.delete(table);
    }

    const inserts = [
      [categories, data.categories],
      [primitives, data.primitives],
      [relationships, data.relationships],
      [quarks, data.quarks],
      [actions, data.actions],
      [mechanisms, data.mechanisms],
      [mechanismActions, data.mechanism_actions],
      [clusters, data.clusters],
      [clusterMembers, data.cluster_members],
      [tags, data.tags],
      [primitiveTags, data.primitive_tags],
      [primitiveMetadata, data.primitive_metadata],
      [provenance, data.provenance],
    ] as const;

    for (const [table, rows] of inserts) {
      if (rows.length) {
        // The JSON snapshot is the canonical source for this read-only registry.
        await tx.insert(table).values(rows as never);
      }
    }
  });

  console.log(`Seeded ${Object.values(data).reduce((sum, rows) => sum + rows.length, 0)} rows.`);
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
