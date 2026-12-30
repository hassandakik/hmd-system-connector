import { createIsolatedMcpHost } from "../../src/mcp/index.mjs";
import type { IsolatedMcpConfig, IsolatedMcpHost } from "../../src/mcp/index.mjs";
import { compileClosedSchema, closedObject } from "../../src/mcp/schema.mjs";
import { createNodeMcpHandler } from "../../src/mcp/node-http.mjs";
import { createNodeMcpWire } from "../../src/mcp/node-wire.mjs";
import { createIsolatedErpMcpIntegration } from "../../src/mcp/erp-host.mjs";
import type { ErpMcpConfig, ErpMcpIntegration } from "../../src/mcp/erp-host.mjs";
import type { CompanyContext } from "../../src/security/erp-ports.mjs";
import type { NodeRequestLike, NodeResponseLike } from "../../src/mcp/node-http.mjs";

export function assemble<C>(config: IsolatedMcpConfig<C>): IsolatedMcpHost {
  const host=createIsolatedMcpHost({...config,wire:createNodeMcpWire()});
  createNodeMcpHandler(host);
  compileClosedSchema(closedObject({itemCode:{type:"string",maxLength:40}})).parse({itemCode:"SYNTHETIC"});
  return host;
}
export function bind<C,A extends CompanyContext>(config: ErpMcpConfig<C,A,NodeRequestLike>): ErpMcpIntegration<NodeRequestLike,NodeResponseLike> {
  return createIsolatedErpMcpIntegration<C,A>(config);
}

import type { Phase6PurchaseConfig } from "../../src/purchasing/index.mjs";
export function bindPurchasing<C,A extends CompanyContext>(config: ErpMcpConfig<C,A,NodeRequestLike>, purchasing: Phase6PurchaseConfig<C>): ErpMcpIntegration<NodeRequestLike,NodeResponseLike> {
  return createIsolatedErpMcpIntegration<C,A>({...config,purchasing});
}

import type { Phase7InventoryConfig } from "../../src/inventory/index.mjs";
export function bindInventory<C,A extends CompanyContext>(config: ErpMcpConfig<C,A,NodeRequestLike>, inventory: Phase7InventoryConfig<C>): ErpMcpIntegration<NodeRequestLike,NodeResponseLike> {
  return createIsolatedErpMcpIntegration<C,A>({...config,inventory});
}

import type { Phase8AccountingConfig } from "../../src/accounting/index.mjs";
export function bindAccounting<C,A extends CompanyContext>(config: ErpMcpConfig<C,A,NodeRequestLike>, accounting: Phase8AccountingConfig<C>): ErpMcpIntegration<NodeRequestLike,NodeResponseLike> {
  return createIsolatedErpMcpIntegration<C,A>({...config,accounting});
}

import type { Phase9FactoryConfig } from "../../src/factory/index.mjs";
export function bindFactory<C,A extends CompanyContext>(config: ErpMcpConfig<C,A,NodeRequestLike>, factory: Phase9FactoryConfig<C>): ErpMcpIntegration<NodeRequestLike,NodeResponseLike> {
  return createIsolatedErpMcpIntegration<C,A>({...config,factory});
}

import type { Phase10RemainingConfig } from "../../src/remaining/index.mjs";
export function bindRemaining<C,A extends CompanyContext>(config: ErpMcpConfig<C,A,NodeRequestLike>, remaining: Phase10RemainingConfig<C>): ErpMcpIntegration<NodeRequestLike,NodeResponseLike> {
  return createIsolatedErpMcpIntegration<C,A>({...config,remaining});
}
