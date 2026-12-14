/**
 * Copied into an isolated, pinned ERP checkout only.
 * Capture actual Express route registration sources without invoking handlers.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import express, { type Express } from "express";
import { afterAll, test } from "vitest";
import { pool } from "../server/db";
import { registerRoutes } from "../server/routes";
import { captureMountPaths, extractLiveRouteStack, type LiveRoute } from "./helpers/routeAccessStack";

type Frame = { file: string; line: number; column: number; blobSha: string };
type Rule = { id: string; guards: string };
type RouteLayer = {
  route?: {
    path: string | string[];
    methods: Record<string, boolean>;
  };
};
type CapturedApp = Express & { router?: { stack?: RouteLayer[] }; _router?: { stack?: RouteLayer[] } };

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
}

function trackedBlobs(): Map<string, string> {
  const result = new Map<string, string>();
  for (const row of git("ls-tree", "-r", "-z", "HEAD").split("\0")) {
    const m = /^100(?:644|755) blob ([0-9a-f]{40})\t(.+)$/.exec(row);
    if (m) result.set(m[2], m[1]);
  }
  return result;
}

function parseFrames(stack: string, root: string, blobs: Map<string, string>): Frame[] {
  const result: Frame[] = [];
  const prefix = root.replace(/\\/g, "/") + "/";
  for (const raw of stack.split("\n")) {
    const line = raw.replace(/\\/g, "/");
    const start = line.indexOf(prefix);
    if (start < 0) continue;
    const relative = line.slice(start + prefix.length);
    const match = /^((?:server|shared)\/[^:\n]+):(\d+):(\d+)\)?\s*$/.exec(relative);
    if (!match) continue;
    const blobSha = blobs.get(match[1]);
    if (!blobSha) continue;
    result.push({ file: match[1], line: Number(match[2]), column: Number(match[3]), blobSha });
  }
  return result;
}

afterAll(async () => {
  await pool.end();
  await new Promise(resolve => setTimeout(resolve, 250));
});

test("trace actual registered routes to pinned ERP source callsites", async () => {
  assert.equal(process.env.NODE_ENV, "test");
  assert.equal(process.env.DATABASE_URL ?? "", "", "No database connection permitted");
  assert.equal(process.env.ENABLE_SCHEDULERS, "false");
  const output = process.env.HMD_ROUTE_TRACE_OUTPUT;
  assert.ok(output, "Isolated trace output path required");
  const root = process.cwd();
  const ref = git("rev-parse", "HEAD").trim();
  const expectedPin = process.env.HMD_EXPECTED_ERP_SHA;
  assert.equal(ref, expectedPin, "Wrong ERP revision");
  const blobs = trackedBlobs();
  const manifest = JSON.parse(readFileSync(path.join(root, "config/route-access-manifest.json"), "utf8")) as { routeCount: number; routes: Rule[] };
  const app = express() as CapturedApp;
  app.set("case sensitive routing", true);
  const mounts = captureMountPaths(app);
  const origin = new WeakMap<object, Frame[]>();
  const originalRoute = app.route.bind(app);
  const previousLimit = Error.stackTraceLimit;
  Error.stackTraceLimit = 40;
  app.route = ((routePath: string | string[]) => {
    const stack = new Error().stack ?? "";
    const route = originalRoute(routePath as string);
    origin.set(route, parseFrames(stack, root, blobs));
    return route;
  }) as typeof app.route;

  let live: LiveRoute[];
  let layers: RouteLayer[];
  try {
    const server = await registerRoutes(app);
    server.close();
    live = extractLiveRouteStack(app, mounts).filter((entry): entry is LiveRoute => entry.kind === "route");
    layers = app.router?.stack ?? app._router?.stack ?? [];
  } finally {
    Error.stackTraceLimit = previousLimit;
    app.route = originalRoute;
  }

  const actual: { id: string; frames: Frame[] }[] = [];
  const occurrences = new Map<string, number>();
  for (const layer of layers) {
    const route = layer.route;
    if (!route) continue;
    const paths = Array.isArray(route.path) ? route.path : [route.path];
    const methods = Object.keys(route.methods).filter(method => route.methods[method]).map(method => method.toUpperCase()).sort();
    for (const routePath of paths) {
      for (const method of methods) {
        const key = method + " " + routePath;
        const occurrence = (occurrences.get(key) ?? 0) + 1;
        occurrences.set(key, occurrence);
        actual.push({ id: key + "#" + occurrence, frames: origin.get(route) ?? [] });
      }
    }
  }
  assert.deepEqual(actual.map(row => row.id), live.map(row => row.id), "Tracer disagrees with upstream route extraction");
  assert.deepEqual(live.map(row => row.id), manifest.routes.map(row => row.id), "Runtime registration order disagrees with access manifest");
  const rows = live.map((row, index) => ({
    routeId: row.id,
    sourceFrames: actual[index].frames,
    guardChainMatches: row.guards.join(" > ") === manifest.routes[index].guards,
    roleGuardCount: row.requiredRoles.length,
    permissionGuardCount: row.requiredPermissions.length,
    status: "registration_source_only",
    enabled: false,
  }));
  const summary = {
    registeredRoutes: rows.length,
    routesWithSourceFrames: rows.filter(row => row.sourceFrames.length > 0).length,
    routesWithoutSourceFrames: rows.filter(row => row.sourceFrames.length === 0).length,
    guardChainMismatches: rows.filter(row => !row.guardChainMatches).length,
    distinctRegistrationFiles: new Set(rows.flatMap(row => row.sourceFrames.slice(0, 1).map(frame => frame.file))).size,
    enabledOperations: 0,
  };
  writeFileSync(output, JSON.stringify({ schemaVersion: 1, erpCommit: ref, summary, routes: rows }, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify(summary, null, 2));
  assert.equal(summary.registeredRoutes, manifest.routeCount);
  assert.equal(summary.guardChainMismatches, 0);
  assert.equal(summary.routesWithoutSourceFrames, 0, "Some registrations lack pinned source frames; inspect trace evidence");
}, 120_000);
