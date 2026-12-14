import type { SecurityConfig, SecurityKernel, OperationDescriptor, Intent, Json } from "../../src/security/index.mjs";
import { createSecurityKernel } from "../../src/security/index.mjs";
import { createNodeSecurityCrypto } from "../../src/security/node-crypto.mjs";
import { createPostgresSecurityStore } from "../../src/security/postgres-store.mjs";
import { createErpSecurityPorts } from "../../src/security/erp-ports.mjs";
import type { SecurityPgClient, SecurityPgPool } from "../../src/security/postgres-store.mjs";
import type { CanonicalErpServices } from "../../src/security/erp-ports.mjs";

// Compile-only integration boundary: no actual ERP connection is opened.
export function typecheckSecurityIntegration<C extends SecurityPgClient>(
  pool: SecurityPgPool<C>,
  canonical: CanonicalErpServices<C>,
  operations: readonly OperationDescriptor<C>[],
): SecurityKernel {
  const ports = createErpSecurityPorts(canonical);
  const config: SecurityConfig<C> = {
    environment: "isolated",
    resource: "https://example.invalid/mcp",
    store: createPostgresSecurityStore(pool),
    crypto: createNodeSecurityCrypto(),
    clock: { now: () => 0 },
    ...ports,
    clients: [{ clientId: "synthetic", type: "public", redirectUris: ["https://client.invalid/callback"] }],
    operations,
  };
  return createSecurityKernel(config);
}
export function normalizedInput(intent: Intent): Json { return intent.input; }
