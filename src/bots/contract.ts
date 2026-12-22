import type { NewThreadRequest } from "@get-bb/plugin-sdk/app";
import { z } from "zod";

export const AVATAR_SHAPE_IDS = [
  "round",
  "blob",
  "squircle",
  "capsule",
  "triangle",
  "hexagon",
  "cloud",
  "droplet",
] as const;

export const AVATAR_EXPRESSION_IDS = [
  "curious",
  "happy",
  "focused",
  "sleepy",
  "neutral",
  "surprised",
  "excited",
  "laughing",
  "angry",
  "sad",
  "scared",
  "suspicious",
  "confused",
  "proud",
  "shy",
  "unimpressed",
] as const;

export const AVATAR_MOTION_IDS = ["calm", "playful", "still"] as const;

export type AvatarShape = (typeof AVATAR_SHAPE_IDS)[number];
export type AvatarExpression = (typeof AVATAR_EXPRESSION_IDS)[number];
export type AvatarMotion = (typeof AVATAR_MOTION_IDS)[number];

const id = z.string().min(1);

export const avatarSchema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  shape: z.enum(AVATAR_SHAPE_IDS),
  expression: z.enum(AVATAR_EXPRESSION_IDS),
  motion: z.enum(AVATAR_MOTION_IDS),
});
export type BotAvatar = z.infer<typeof avatarSchema>;

export const stateHashesSchema = z.object({
  "SOUL.md": z.string().nullable(),
  "AGENTS.md": z.string().nullable(),
  "MEMORY.md": z.string().nullable(),
  "settings.json": z.string().nullable(),
});

export const launchPresetSchema = z.object({
  execution: z
    .object({
      providerId: z.string().trim().min(1),
      model: z.string().trim().min(1),
      reasoningLevel: z.string().min(1),
      serviceTier: z.string().min(1).optional(),
      permissionMode: z.enum(["accept-edits", "auto", "full"]).nullable(),
    })
    .nullable(),
  workspace: z.enum(["checkout", "worktree"]),
  initialPrompt: z.string().max(8192),
});
export type LaunchPreset = z.infer<typeof launchPresetSchema>;

export const botMetadataSchema = z.object({
  id,
  name: z.string().min(1).max(120),
  role: z.string().max(80),
  avatar: avatarSchema,
  hostId: id,
  stateReady: z.boolean(),
  legacyHomeProjectId: id.nullable(),
  linkedProjectIds: z.array(id),
  mainThreadId: id.nullable(),
  hiddenUntilActivity: z.boolean(),
  hiddenAt: z.number().nullable(),
  threadOrder: z.array(id).optional(),
  launchPreset: launchPresetSchema.nullable().optional(),
  sectionId: id.nullable(),
  order: z.number().int().nonnegative(),
  soul: z.string().max(4096),
  agents: z.string().max(4096),
  memory: z.string().max(16384),
  settings: z.record(z.string(), z.json()),
  stateHashes: stateHashesSchema,
  updatedAt: z.number(),
  legacyProjectId: id.nullable(),
});
export type BotMetadata = z.infer<typeof botMetadataSchema>;

export const botSectionSchema = z.object({
  id,
  name: z.string().min(1).max(80),
  order: z.number().int().nonnegative(),
});
export type BotSection = z.infer<typeof botSectionSchema>;

export const botHostSchema = z.object({
  id,
  name: z.string(),
  connected: z.boolean(),
});
export type BotHost = z.infer<typeof botHostSchema>;

export const botProjectSchema = z.object({
  id,
  name: z.string(),
});
export type BotProject = z.infer<typeof botProjectSchema>;

export const projectOwnerSchema = z.object({
  projectId: id,
  botId: id,
});
export type ProjectOwner = z.infer<typeof projectOwnerSchema>;

export const upstreamBotsListSchema = z.object({
  bots: z.array(botMetadataSchema),
  hosts: z.array(botHostSchema),
  sections: z.array(botSectionSchema),
  projects: z.array(botProjectSchema),
  threadBindings: z.array(z.object({ threadId: id, botId: id })),
  warnings: z.array(z.string()),
  personalProjectId: z.string(),
  projectOwners: z.array(projectOwnerSchema).optional(),
  completions: z.array(z.object({ threadId: id, completedAt: z.number() })).optional(),
  detachedThreadIds: z.array(id).optional(),
});

export const botsListOutputSchema = upstreamBotsListSchema.extend({
  available: z.boolean(),
});
export type BotsListResult = z.infer<typeof botsListOutputSchema>;

const workflowStatusSchema = z.enum(["working", "waiting", "error", "idle"]);
export const workflowRunSchema = z.object({
  key: z.string().min(1),
  ownerThreadId: id,
  name: z.string(),
  runId: z.string().nullable(),
  status: workflowStatusSchema,
  startedAt: z.number(),
  agents: z.array(
    z.object({
      threadId: id,
      title: z.string(),
      status: workflowStatusSchema,
      createdAt: z.number(),
    }),
  ),
});
export type WorkflowRun = z.infer<typeof workflowRunSchema>;

const resourceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("thread"), label: z.string(), threadId: id, projectId: id.optional() }).strict(),
  z.object({ kind: z.literal("project"), label: z.string(), projectId: id }).strict(),
  z.object({ kind: z.literal("section"), label: z.string(), sectionId: id }).strict(),
  z.object({
    kind: z.literal("path"),
    label: z.string(),
    path: z.string(),
    entryKind: z.enum(["file", "directory"]),
    source: z.enum(["workspace", "thread-storage"]),
  }).strict(),
  z.object({
    kind: z.literal("command"),
    label: z.string(),
    name: z.string(),
    argumentHint: z.string().nullable(),
    origin: z.enum(["builtin", "project", "user"]),
    source: z.enum(["command", "skill"]),
    trigger: z.literal("/"),
  }).strict(),
  z.object({
    kind: z.literal("plugin"),
    label: z.string(),
    pluginId: id,
    itemId: id,
    icon: z.string().nullable().optional(),
  }).strict(),
]);

const visibilitySchema = z.literal("agent-only").optional();

const inputBlockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string(),
    mentions: z.array(
      z.object({
        start: z.number().int().nonnegative(),
        end: z.number().int().nonnegative(),
        resource: resourceSchema,
      }).strict(),
    ),
    visibility: visibilitySchema,
  }).strict(),
  z.object({ type: z.literal("image"), url: z.string(), visibility: visibilitySchema }).strict(),
  z.object({ type: z.literal("localImage"), path: z.string(), visibility: visibilitySchema }).strict(),
  z.object({
    type: z.literal("localFile"),
    path: z.string(),
    mimeType: z.string().optional(),
    name: z.string().optional(),
    sizeBytes: z.number().nonnegative().optional(),
    visibility: visibilitySchema,
  }).strict(),
]);

const environmentSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("provider"),
    environmentProviderId: id,
    inputs: z.json().nullable().default(null),
    machine: z
      .discriminatedUnion("type", [
        z.object({ type: z.literal("existing"), hostId: id }).strict(),
        z.object({
          type: z.literal("new"),
          machineProviderId: id,
          inputs: z.json().nullable().default(null),
        }).strict(),
      ])
      .optional(),
  }).strict(),
  z.object({ type: z.literal("reuse"), environmentId: id }).strict(),
  z.object({ type: z.literal("project-default") }).strict(),
  z.object({
    type: z.literal("host"),
    hostId: id.optional(),
    workspace: z.discriminatedUnion("type", [
      z.object({ type: z.literal("personal") }).strict(),
      z.object({
        type: z.literal("unmanaged"),
        path: z.string().nullable(),
        branch: z
          .discriminatedUnion("kind", [
            z.object({ kind: z.literal("existing"), name: id }).strict(),
            z.object({ kind: z.literal("new"), baseBranch: id }).strict(),
          ])
          .optional(),
      }).strict(),
      z.object({
        type: z.literal("managed-worktree"),
        baseBranch: z.discriminatedUnion("kind", [
          z.object({ kind: z.literal("default") }).strict(),
          z.object({ kind: z.literal("named"), name: id }).strict(),
        ]),
      }).strict(),
    ]),
  }).strict(),
]);

const sourceSchema = z.enum(["explicit", "client-preference"]).optional();

export const newThreadRequestSchema: z.ZodType<NewThreadRequest> = z.object({
  projectId: id,
  providerId: id,
  model: z.string(),
  reasoningLevel: z.string().min(1),
  permissionMode: z.enum(["accept-edits", "auto", "full"]),
  serviceTier: z.string().min(1).optional(),
  sessionOptions: z.record(z.string(), z.union([z.string(), z.boolean()])).optional(),
  executionInputSources: z.object({
    providerId: sourceSchema,
    model: sourceSchema,
    reasoningLevel: sourceSchema,
    permissionMode: sourceSchema,
    serviceTier: sourceSchema,
  }).strict(),
  environment: environmentSchema,
  input: z.array(inputBlockSchema).min(1),
  sendAt: z.number().int().nonnegative().optional(),
}).strict();

export const botEditFields = {
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().max(80),
  avatar: avatarSchema,
  sectionId: id.nullable(),
  linkedProjectIds: z.array(id).max(100),
  ownedProjectIds: z.array(id).max(100).optional(),
  soul: z.string().max(4096),
  memory: z.string().max(3000).optional(),
  settings: z.record(z.string(), z.json()).optional(),
};
