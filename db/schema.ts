import {
  int,
  mysqlTable,
  primaryKey,
  text,
  varchar,
} from "drizzle-orm/mysql-core";

export const categories = mysqlTable("categories", {
  id: int("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull().unique(),
  description: text("description"),
});

export const primitives = mysqlTable("primitives", {
  id: varchar("id", { length: 80 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  categoryId: int("category_id"),
  description: text("description"),
  signalsModel: text("signals_model"),
  adaptations: text("adaptations"),
  source: text("source"),
  createdAt: varchar("created_at", { length: 64 }),
});

export const relationships = mysqlTable("relationships", {
  id: int("id").primaryKey(),
  fromPrimitiveId: varchar("from_primitive_id", { length: 80 }),
  toPrimitiveId: varchar("to_primitive_id", { length: 80 }),
  relType: varchar("rel_type", { length: 60 }).notNull(),
  description: text("description"),
  strength: int("strength").default(5),
});

export const quarks = mysqlTable("quarks", {
  id: int("id").primaryKey(),
  primitiveId: varchar("primitive_id", { length: 80 }),
  name: varchar("name", { length: 255 }).notNull(),
  type: varchar("type", { length: 80 }),
  description: text("description"),
});

export const actions = mysqlTable("actions", {
  id: int("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  primitiveId: varchar("primitive_id", { length: 80 }),
  implementationNotes: text("implementation_notes"),
});

export const mechanisms = mysqlTable("mechanisms", {
  id: int("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  solvesProblem: text("solves_problem"),
  generatesUplift: text("generates_uplift"),
  type: varchar("type", { length: 80 }),
});

export const mechanismActions = mysqlTable(
  "mechanism_actions",
  {
    mechanismId: int("mechanism_id"),
    actionId: int("action_id"),
  },
  (table) => [primaryKey({ columns: [table.mechanismId, table.actionId] })],
);

export const clusters = mysqlTable("clusters", {
  id: int("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
});

export const clusterMembers = mysqlTable(
  "cluster_members",
  {
    clusterId: int("cluster_id"),
    primitiveId: varchar("primitive_id", { length: 80 }),
    role: varchar("role", { length: 80 }),
  },
  (table) => [primaryKey({ columns: [table.clusterId, table.primitiveId] })],
);

export const tags = mysqlTable("tags", {
  id: int("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull().unique(),
  description: text("description"),
});

export const primitiveTags = mysqlTable(
  "primitive_tags",
  {
    primitiveId: varchar("primitive_id", { length: 80 }),
    tagId: int("tag_id"),
  },
  (table) => [primaryKey({ columns: [table.primitiveId, table.tagId] })],
);

export const primitiveMetadata = mysqlTable(
  "primitive_metadata",
  {
    primitiveId: varchar("primitive_id", { length: 80 }),
    key: varchar("key", { length: 255 }).notNull(),
    value: text("value"),
  },
  (table) => [primaryKey({ columns: [table.primitiveId, table.key] })],
);

export const provenance = mysqlTable("provenance", {
  id: int("id").primaryKey(),
  entityType: varchar("entity_type", { length: 80 }).notNull(),
  entityId: varchar("entity_id", { length: 255 }).notNull(),
  sourceType: varchar("source_type", { length: 120 }),
  sourceRef: text("source_ref"),
  description: text("description"),
  novelSolution: text("novel_solution"),
  timestamp: varchar("timestamp", { length: 64 }),
});
