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
} from "@db/schema";
import { sourceReceipt } from "@contracts/source";
import { getDb } from "./connection";

function duplicateExcess(values: string[]) {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts.values()].reduce((sum, count) => sum + Math.max(0, count - 1), 0);
}

export async function getCatalogSnapshot() {
  const db = getDb();
  const [
    categoryRows,
    primitiveRows,
    relationshipRows,
    quarkRows,
    actionRows,
    mechanismRows,
    mechanismActionRows,
    clusterRows,
    clusterMemberRows,
    tagRows,
    primitiveTagRows,
    metadataRows,
    provenanceRows,
  ] = await Promise.all([
    db.select().from(categories),
    db.select().from(primitives),
    db.select().from(relationships),
    db.select().from(quarks),
    db.select().from(actions),
    db.select().from(mechanisms),
    db.select().from(mechanismActions),
    db.select().from(clusters),
    db.select().from(clusterMembers),
    db.select().from(tags),
    db.select().from(primitiveTags),
    db.select().from(primitiveMetadata),
    db.select().from(provenance),
  ]);

  const primitiveById = new Map(primitiveRows.map((primitive) => [primitive.id, primitive]));
  const categoryById = new Map(categoryRows.map((category) => [category.id, category]));
  const mechanismById = new Map(mechanismRows.map((mechanism) => [mechanism.id, mechanism]));
  const tagById = new Map(tagRows.map((tag) => [tag.id, tag]));
  const clusterById = new Map(clusterRows.map((cluster) => [cluster.id, cluster]));

  const functionalOutputs = primitiveRows.map((primitive) => {
    const outgoing = relationshipRows
      .filter((relationship) => relationship.fromPrimitiveId === primitive.id)
      .map((relationship) => ({
        ...relationship,
        targetName: primitiveById.get(relationship.toPrimitiveId ?? "")?.name ?? "Unresolved target",
        targetCategory: categoryById.get(
          primitiveById.get(relationship.toPrimitiveId ?? "")?.categoryId ?? -1,
        )?.name ?? "Uncategorised",
      }));
    const incoming = relationshipRows
      .filter((relationship) => relationship.toPrimitiveId === primitive.id)
      .map((relationship) => ({
        ...relationship,
        sourceName: primitiveById.get(relationship.fromPrimitiveId ?? "")?.name ?? "Unresolved source",
      }));
    const primitiveActions = actionRows
      .filter((action) => action.primitiveId === primitive.id)
      .map((action) => ({
        ...action,
        mechanisms: mechanismActionRows
          .filter((link) => link.actionId === action.id)
          .flatMap((link) => {
            const mechanism = mechanismById.get(link.mechanismId ?? -1);
            return mechanism ? [mechanism] : [];
          }),
      }));
    const recordedUplift = [
      ...new Set(
        primitiveActions.flatMap((action) =>
          action.mechanisms.flatMap((mechanism) =>
            mechanism.generatesUplift ? [mechanism.generatesUplift] : [],
          ),
        ),
      ),
    ];

    return {
      primitiveId: primitive.id,
      outgoing,
      incoming,
      actions: primitiveActions,
      quarks: quarkRows.filter((quark) => quark.primitiveId === primitive.id),
      tags: primitiveTagRows
        .filter((link) => link.primitiveId === primitive.id)
        .flatMap((link) => {
          const tag = tagById.get(link.tagId ?? -1);
          return tag ? [tag.name] : [];
        }),
      clusters: clusterMemberRows
        .filter((member) => member.primitiveId === primitive.id)
        .map((member) => ({
          role: member.role,
          cluster: clusterById.get(member.clusterId ?? -1) ?? null,
        })),
      provenance: provenanceRows.filter(
        (record) => record.entityType === "primitive" && record.entityId === primitive.id,
      ),
      metadata: Object.fromEntries(
        metadataRows
          .filter((record) => record.primitiveId === primitive.id)
          .map((record) => [record.key, record.value]),
      ),
      recordedUplift,
      metrics: {
        inDegree: incoming.length,
        outDegree: outgoing.length,
        degree: incoming.length + outgoing.length,
        outgoingStrength: outgoing.reduce((sum, relationship) => sum + (relationship.strength ?? 5), 0),
        incomingStrength: incoming.reduce((sum, relationship) => sum + (relationship.strength ?? 5), 0),
      },
    };
  });

  const connectedIds = new Set(
    relationshipRows.flatMap((relationship) => [
      relationship.fromPrimitiveId,
      relationship.toPrimitiveId,
    ]),
  );
  const orphanRelationships = relationshipRows.filter(
    (relationship) =>
      !relationship.fromPrimitiveId ||
      !relationship.toPrimitiveId ||
      !primitiveById.has(relationship.fromPrimitiveId) ||
      !primitiveById.has(relationship.toPrimitiveId),
  ).length;
  const malformedPrimitiveRecords = primitiveRows.filter(
    (primitive) =>
      primitive.name.trim().startsWith("{'id'") ||
      primitive.name.trim().startsWith("{\"id\"") ||
      primitive.description?.trim().startsWith("{\"id\""),
  ).length;
  const linkedActionIds = new Set(mechanismActionRows.map((link) => link.actionId));
  const linkedMechanismIds = new Set(mechanismActionRows.map((link) => link.mechanismId));

  const periods = [...new Set(primitiveRows.flatMap((primitive) => {
    const date = primitive.createdAt?.slice(0, 10);
    return date ? [date] : [];
  }))]
    .sort()
    .map((id) => ({
      id,
      primitiveCount: primitiveRows.filter((primitive) => primitive.createdAt?.startsWith(id)).length,
    }));

  return {
    source: sourceReceipt,
    summary: {
      primitives: primitiveRows.length,
      relationships: relationshipRows.length,
      categories: categoryRows.length,
      mechanisms: mechanismRows.length,
      actions: actionRows.length,
      quarks: quarkRows.length,
      provenance: provenanceRows.length,
      relationshipWeight: relationshipRows.reduce((sum, relationship) => sum + (relationship.strength ?? 5), 0),
    },
    quality: {
      orphanRelationships,
      isolatedPrimitives: primitiveRows.filter((primitive) => !connectedIds.has(primitive.id)).length,
      duplicateRelationships: duplicateExcess(
        relationshipRows.map((relationship) =>
          [relationship.fromPrimitiveId, relationship.toPrimitiveId, relationship.relType].join("|"),
        ),
      ),
      duplicatePrimitiveNames: duplicateExcess(primitiveRows.map((primitive) => primitive.name.trim().toLowerCase())),
      duplicateMechanismNames: duplicateExcess(mechanismRows.map((mechanism) => mechanism.name.trim().toLowerCase())),
      malformedPrimitiveRecords,
      actionsWithoutPrimitive: actionRows.filter((action) => !action.primitiveId || !primitiveById.has(action.primitiveId)).length,
      actionsWithoutMechanism: actionRows.filter((action) => !linkedActionIds.has(action.id)).length,
      mechanismsWithoutAction: mechanismRows.filter((mechanism) => !linkedMechanismIds.has(mechanism.id)).length,
    },
    periods,
    categories: categoryRows,
    primitives: primitiveRows,
    relationships: relationshipRows,
    mechanisms: mechanismRows,
    actions: actionRows,
    functionalOutputs,
  };
}
