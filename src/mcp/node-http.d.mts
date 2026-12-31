import type { MaybePromise } from "../security/index.mjs";
import type { IsolatedMcpHost, LiveReadOnlyMcpHost } from "./index.mjs";
/** Structural interfaces keep the connector package independent of @types/node. */
export interface NodeRequestLike {
  readonly url?: string | undefined;
  readonly method?: string | undefined;
  readonly rawHeaders: readonly string[];
  readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
  readonly socket?: { readonly remoteAddress?: string | undefined } | undefined;
}
export interface NodeResponseLike {
  readonly destroyed: boolean;
  readonly writableEnded: boolean;
  writeHead(status: number, headers: Record<string, string | number>): unknown;
  end(body?: string): unknown;
}
export type NodeMcpHandler<R extends NodeRequestLike = NodeRequestLike, S extends NodeResponseLike = NodeResponseLike> = (req: R, res: S, next?: () => void) => Promise<void>;
export function createNodeMcpHandler<R extends NodeRequestLike = NodeRequestLike, S extends NodeResponseLike = NodeResponseLike>(
  host: IsolatedMcpHost | LiveReadOnlyMcpHost,
  options?: { resolveBrowserContext?(req: R): MaybePromise<unknown>; /** The caller's address, for a host behind a trusted proxy. Default: the socket. */ resolvePeer?(req: R): string | undefined; maxReaders?: number; bodyTimeoutMs?: number },
): NodeMcpHandler<R, S>;
