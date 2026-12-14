import type { Json } from "../security/index.mjs";
export interface ObjectSchema {
  readonly type: "object";
  readonly properties: Readonly<Record<string, ClosedSchema>>;
  readonly required: readonly string[];
  readonly additionalProperties: false;
  readonly description?: string;
}
export type ClosedSchema =
  | ObjectSchema
  | { readonly type: "array"; readonly items: ClosedSchema; readonly maxItems: number; readonly minItems?: number; readonly description?: string }
  | { readonly type: "string"; readonly maxLength: number; readonly minLength?: number; readonly enum?: readonly string[]; readonly description?: string }
  | { readonly type: "number" | "integer"; readonly minimum: number; readonly maximum: number; readonly description?: string }
  | { readonly type: "boolean" | "null"; readonly description?: string };
export interface CompiledSchema { readonly schema: ObjectSchema; parse(value: unknown): Json }
export function compileClosedSchema(schema: ObjectSchema): CompiledSchema;
export function closedObject(properties: Readonly<Record<string, ClosedSchema>>, required?: readonly string[]): ObjectSchema;
