import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../api/router";

export type CatalogSnapshot = inferRouterOutputs<AppRouter>["catalog"]["snapshot"];
export type PrimitiveRow = CatalogSnapshot["primitives"][number];
export type FunctionalOutput = CatalogSnapshot["functionalOutputs"][number];

export type FlowNode = {
  id: string;
  name: string;
  stage: number;
  stageId: string;
  order: number;
  colorIndex: number;
  primitiveId?: string;
};

export type FlowPath = {
  period: string;
  path: string[];
  value: number;
  relationshipId: number;
  sourcePrimitiveId: string;
  targetPrimitiveId: string;
};

const relationNames: Record<string, string> = {
  enables: "Enables",
  sparks: "Sparks",
  models: "Models",
  amplifies: "Amplifies",
  composes: "Composes",
  derives: "Derives",
  mitigates: "Mitigates",
  modulates: "Modulates",
  supports: "Supports",
  builds: "Builds",
  depends_on: "Depends on",
};

const dateLabel = (date: string) =>
  new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

export function buildFlowData(snapshot: CatalogSnapshot) {
  const primitiveById = new Map(snapshot.primitives.map((primitive) => [primitive.id, primitive]));
  const categoryById = new Map(snapshot.categories.map((category) => [category.id, category]));
  const categoryColor = new Map(snapshot.categories.map((category, index) => [category.id, index]));
  const relationTypes = [...new Set(snapshot.relationships.map((relationship) => relationship.relType))].sort();

  const nodes: FlowNode[] = [];
  snapshot.categories.forEach((category, index) => {
    const colorIndex = categoryColor.get(category.id) ?? index;
    nodes.push({
      id: `origin-category-${category.id}`,
      name: category.name,
      stage: 0,
      stageId: "origin",
      order: index,
      colorIndex,
    });
    nodes.push({
      id: `output-category-${category.id}`,
      name: category.name,
      stage: 4,
      stageId: "output",
      order: index,
      colorIndex,
    });
  });

  snapshot.primitives.forEach((primitive, index) => {
    const colorIndex = categoryColor.get(primitive.categoryId ?? -1) ?? 0;
    nodes.push({
      id: `source-primitive-${primitive.id}`,
      name: primitive.name,
      stage: 1,
      stageId: "source-primitive",
      order: index,
      colorIndex,
      primitiveId: primitive.id,
    });
    nodes.push({
      id: `target-primitive-${primitive.id}`,
      name: primitive.name,
      stage: 3,
      stageId: "target-primitive",
      order: index,
      colorIndex,
      primitiveId: primitive.id,
    });
  });

  relationTypes.forEach((relationType, index) => {
    nodes.push({
      id: `relation-${relationType}`,
      name: relationNames[relationType] ?? relationType.replaceAll("_", " "),
      stage: 2,
      stageId: "relationship",
      order: index,
      colorIndex: 5 + (index % 3),
    });
  });

  const paths: FlowPath[] = snapshot.relationships.flatMap((relationship) => {
    const source = primitiveById.get(relationship.fromPrimitiveId ?? "");
    const target = primitiveById.get(relationship.toPrimitiveId ?? "");
    if (!source || !target) return [];
    const sourceDate = source.createdAt?.slice(0, 10) ?? snapshot.periods[0]?.id;
    const targetDate = target.createdAt?.slice(0, 10) ?? snapshot.periods[0]?.id;
    const period = [sourceDate, targetDate].sort().at(-1);
    if (!period) return [];
    return [{
      period,
      path: [
        `origin-category-${source.categoryId ?? "none"}`,
        `source-primitive-${source.id}`,
        `relation-${relationship.relType}`,
        `target-primitive-${target.id}`,
        `output-category-${target.categoryId ?? "none"}`,
      ],
      value: relationship.strength ?? 5,
      relationshipId: relationship.id,
      sourcePrimitiveId: source.id,
      targetPrimitiveId: target.id,
    }];
  });

  const frames = snapshot.periods.map((period) => {
    const periodPaths = paths.filter((path) => path.period === period.id);
    return {
      id: period.id,
      label: dateLabel(period.id),
      primitiveCount: period.primitiveCount,
      count: periodPaths.length,
      total: periodPaths.reduce((sum, path) => sum + path.value, 0),
      nodes: snapshot.categories.map((category) => ({
        id: `origin-category-${category.id}`,
        value: periodPaths
          .filter((path) => path.path[0] === `origin-category-${category.id}`)
          .reduce((sum, path) => sum + path.value, 0),
      })),
    };
  });

  return { dataset: { nodes, frames }, paths };
}

export function getPeriodLabel(period: string) {
  return dateLabel(period);
}

export function categoryName(snapshot: CatalogSnapshot, primitive: PrimitiveRow) {
  return categoryById(snapshot).get(primitive.categoryId ?? -1)?.name ?? "Uncategorised";
}

function categoryById(snapshot: CatalogSnapshot) {
  return new Map(snapshot.categories.map((category) => [category.id, category]));
}
